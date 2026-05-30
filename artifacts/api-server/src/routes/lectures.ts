import { Router } from "express";
import { db, lecturesTable, chaptersTable, subjectsTable, completionLogTable, revisionsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import {
  ListLecturesQueryParams,
  CreateLectureBody,
  ImportLecturesBody,
  GetLectureParams,
  UpdateLectureParams,
  UpdateLectureBody,
  DeleteLectureParams,
  CompleteLectureParams,
} from "@workspace/api-zod";
import { createRevisionsForLecture } from "./revisions";
import { enrichChapter } from "./chapters";

const router = Router();

// ── PARSER ──────────────────────────────────────────────────────────────────
function parseDuration(durStr: string): number {
  const full = durStr.match(/(\d+)h:?(\d+)m/);
  if (full) return parseInt(full[1]) * 60 + parseInt(full[2]);
  const hoursOnly = durStr.match(/(\d+)h/);
  if (hoursOnly) return parseInt(hoursOnly[1]) * 60;
  const minsOnly = durStr.match(/(\d+)m/);
  if (minsOnly) return parseInt(minsOnly[1]);
  return 0;
}

interface ParsedLecture {
  chapterName: string;
  lectureNumber: number;
  title: string;
  durationMinutes: number;
  dppAvailable: boolean;
  isExtraLecture: boolean;
  isRescheduled: boolean;
  isHomeworkDiscussion: boolean;
  isRecorded: boolean;
}

function parseLectureTitle(line: string): ParsedLecture | null {
  const lineStripped = line.replace(/^\d+\.\s*/, "").trim();
  if (!lineStripped) return null;

  const parts = lineStripped.split("|");
  const durationPart = parts[parts.length - 1]?.trim() ?? "";
  const durationMinutes = parseDuration(durationPart);

  const mainPart = parts.slice(0, -1).join("|").trim();
  const chapterMatch = mainPart.match(/^(.+?)\s+(\d+)\s*:/);
  if (!chapterMatch) return null;

  const chapterName = chapterMatch[1].trim();
  const lectureNumber = parseInt(chapterMatch[2]);
  const titleRest = mainPart.replace(chapterMatch[0], "").trim();

  const noDpp = /NO DPP/i.test(mainPart);
  const isExtraLecture = /Extra Lecture/i.test(mainPart);
  const isRescheduled = /Rescheduled/i.test(mainPart);
  const isHomeworkDiscussion = /Home ?Work Discussion/i.test(mainPart);
  const isRecorded = /\bRecorded\b/i.test(mainPart);

  const titleParts = titleRest
    .split(/\|\|/)
    .map(p => p.trim())
    .filter(p =>
      p &&
      !/^NO DPP$/i.test(p) &&
      !/^Extra Lecture$/i.test(p) &&
      !/^Rescheduled/i.test(p) &&
      !/^Home ?Work Discussion$/i.test(p) &&
      !/^Recorded$/i.test(p)
    );

  const title = titleParts.length > 0
    ? titleParts.join(" | ")
    : `${chapterName} ${lectureNumber}`;

  return {
    chapterName,
    lectureNumber,
    title,
    durationMinutes,
    dppAvailable: !noDpp,
    isExtraLecture,
    isRescheduled,
    isHomeworkDiscussion,
    isRecorded,
  };
}

function computeRevisionStatus(r: { completed: boolean; dueDate: Date | string }) {
  if (r.completed) return "completed";
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const due = new Date(r.dueDate); due.setHours(0, 0, 0, 0);
  if (due < today) return "overdue";
  if (due.getTime() === today.getTime()) return "due_today";
  return "upcoming";
}

// ── ROUTES ───────────────────────────────────────────────────────────────────

router.get("/lectures", async (req, res) => {
  const params = ListLecturesQueryParams.parse(req.query);
  let rows = await db.select().from(lecturesTable).orderBy(lecturesTable.chapterId, lecturesTable.lectureNumber);

  if (params.chapterId) rows = rows.filter(l => l.chapterId === params.chapterId);
  if (params.subjectId) rows = rows.filter(l => l.subjectId === params.subjectId);
  if (params.completed !== undefined) rows = rows.filter(l => l.lectureCompleted === params.completed);

  const revisions = await db.select({ lectureId: revisionsTable.lectureId, id: revisionsTable.id }).from(revisionsTable);
  const revCountMap: Record<number, number> = {};
  revisions.forEach(r => { revCountMap[r.lectureId] = (revCountMap[r.lectureId] ?? 0) + 1; });

  res.json(rows.map(l => ({ ...l, revisionCount: revCountMap[l.id] ?? 0 })));
});

router.post("/lectures", async (req, res) => {
  const body = CreateLectureBody.parse(req.body);
  const [lecture] = await db.insert(lecturesTable).values({
    chapterId: body.chapterId,
    subjectId: body.subjectId,
    lectureNumber: body.lectureNumber,
    title: body.title,
    durationMinutes: body.durationMinutes,
    dppAvailable: body.dppAvailable ?? true,
    isExtraLecture: body.isExtraLecture ?? false,
    isRescheduled: body.isRescheduled ?? false,
    isHomeworkDiscussion: body.isHomeworkDiscussion ?? false,
    isRecorded: body.isRecorded ?? false,
  }).returning();
  res.status(201).json({ ...lecture, revisionCount: 0 });
});

router.post("/lectures/import", async (req, res) => {
  const body = ImportLecturesBody.parse(req.body);
  const { rawText, subjectName } = body;

  const existingSubjects = await db.select().from(subjectsTable).where(eq(subjectsTable.name, subjectName));
  let subject = existingSubjects[0];

  if (!subject) {
    const colorMap: Record<string, string> = {
      Physics: "#3b82f6",
      Chemistry: "#10b981",
      Mathematics: "#f59e0b",
    };
    const inserted = await db.insert(subjectsTable).values({
      name: subjectName,
      color: colorMap[subjectName] ?? "#6366f1",
    }).returning();
    subject = inserted[0];
  }

  const lines = rawText.split("\n").map(l => l.trim()).filter(Boolean);
  const chapterMap = new Map<string, typeof chaptersTable.$inferSelect>();
  const chaptersCreatedSet = new Set<string>();
  let lecturesCreated = 0;
  let totalMinutes = 0;

  const existingChapters = await db.select().from(chaptersTable).where(eq(chaptersTable.subjectId, subject.id));
  existingChapters.forEach(ch => chapterMap.set(ch.name, ch));

  for (const line of lines) {
    const parsed = parseLectureTitle(line);
    if (!parsed) continue;

    const { chapterName, lectureNumber, title, durationMinutes,
      dppAvailable, isExtraLecture, isRescheduled, isHomeworkDiscussion, isRecorded } = parsed;

    let chapter = chapterMap.get(chapterName);
    if (!chapter) {
      const allExisting = await db.select().from(chaptersTable).where(eq(chaptersTable.subjectId, subject.id));
      const inserted = await db.insert(chaptersTable).values({
        subjectId: subject.id,
        name: chapterName,
        order: allExisting.length,
      }).returning();
      chapter = inserted[0];
      chapterMap.set(chapterName, chapter);
      chaptersCreatedSet.add(chapterName);
    }

    const existing = await db.select().from(lecturesTable).where(and(
      eq(lecturesTable.chapterId, chapter.id),
      eq(lecturesTable.lectureNumber, lectureNumber)
    ));

    if (existing.length === 0) {
      await db.insert(lecturesTable).values({
        chapterId: chapter.id,
        subjectId: subject.id,
        lectureNumber,
        title,
        durationMinutes,
        dppAvailable,
        isExtraLecture,
        isRescheduled,
        isHomeworkDiscussion,
        isRecorded,
      });
      lecturesCreated++;
      totalMinutes += durationMinutes;
    }
  }

  const allChapters = await db.select().from(chaptersTable).where(eq(chaptersTable.subjectId, subject.id));
  const enriched = await Promise.all(allChapters.map(enrichChapter));

  res.json({
    chaptersCreated: chaptersCreatedSet.size,
    lecturesCreated,
    totalMinutes,
    chapters: enriched,
  });
});

router.get("/lectures/:id", async (req, res) => {
  const { id } = GetLectureParams.parse({ id: Number(req.params.id) });
  const [lecture] = await db.select().from(lecturesTable).where(eq(lecturesTable.id, id));
  if (!lecture) {
    res.status(404).json({ error: "Lecture not found" });
    return;
  }
  const revs = await db.select().from(revisionsTable).where(eq(revisionsTable.lectureId, id));
  res.json({ ...lecture, revisionCount: revs.length });
});

router.patch("/lectures/:id", async (req, res) => {
  const { id } = UpdateLectureParams.parse({ id: Number(req.params.id) });
  const body = UpdateLectureBody.parse(req.body);

  const updates: Record<string, unknown> = {};
  if (body.title !== undefined) updates.title = body.title;
  if (body.durationMinutes !== undefined) updates.durationMinutes = body.durationMinutes;
  if (body.dppAvailable !== undefined) updates.dppAvailable = body.dppAvailable;
  if (body.lectureCompleted !== undefined) updates.lectureCompleted = body.lectureCompleted;
  if (body.homeworkCompleted !== undefined) updates.homeworkCompleted = body.homeworkCompleted;
  if (body.notesCompleted !== undefined) updates.notesCompleted = body.notesCompleted;
  if (body.pyqPracticed !== undefined) updates.pyqPracticed = body.pyqPracticed;
  if (body.modulePracticed !== undefined) updates.modulePracticed = body.modulePracticed;
  if (body.completionDate !== undefined) {
    updates.completionDate = body.completionDate ? new Date(body.completionDate) : null;
  }

  const updated = await db.update(lecturesTable).set(updates).where(eq(lecturesTable.id, id)).returning();
  if (!updated[0]) {
    res.status(404).json({ error: "Lecture not found" });
    return;
  }
  const lecture = updated[0];

  const eventTypes: string[] = [];
  if (body.homeworkCompleted === true) eventTypes.push("homework");
  if (body.notesCompleted === true) eventTypes.push("notes");
  if (body.pyqPracticed === true) eventTypes.push("pyq");
  for (const et of eventTypes) {
    await db.insert(completionLogTable).values({
      entityType: et,
      entityId: lecture.id,
      subjectId: lecture.subjectId,
    });
  }

  const revs = await db.select().from(revisionsTable).where(eq(revisionsTable.lectureId, id));
  res.json({ ...lecture, revisionCount: revs.length });
});

router.delete("/lectures/:id", async (req, res) => {
  const { id } = DeleteLectureParams.parse({ id: Number(req.params.id) });
  await db.delete(lecturesTable).where(eq(lecturesTable.id, id));
  res.status(204).end();
});

router.post("/lectures/:id/complete", async (req, res) => {
  const { id } = CompleteLectureParams.parse({ id: Number(req.params.id) });
  const existing = await db.select().from(lecturesTable).where(eq(lecturesTable.id, id));
  if (!existing[0]) {
    res.status(404).json({ error: "Lecture not found" });
    return;
  }

  const now = new Date();
  const updatedRows = await db.update(lecturesTable).set({
    lectureCompleted: true,
    completionDate: now,
  }).where(eq(lecturesTable.id, id)).returning();
  const lecture = updatedRows[0];

  await db.insert(completionLogTable).values({
    entityType: "lecture",
    entityId: lecture.id,
    subjectId: lecture.subjectId,
    completedAt: now,
  });

  await createRevisionsForLecture(id, now);
  const revRows = await db.select().from(revisionsTable).where(eq(revisionsTable.lectureId, id));

  const enrichedRevisions = revRows.map(r => ({
    ...r,
    status: computeRevisionStatus(r),
    lectureTitle: lecture.title,
  }));

  res.json({ lecture: { ...lecture, revisionCount: revRows.length }, revisions: enrichedRevisions });
});

export default router;
