import { Router } from "express";
import { db, chaptersTable, lecturesTable, revisionsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import {
  ListChaptersQueryParams,
  CreateChapterBody,
  GetChapterParams,
  UpdateChapterParams,
  UpdateChapterBody,
  DeleteChapterParams,
} from "@workspace/api-zod";

const router = Router();

export async function enrichChapter(chapter: typeof chaptersTable.$inferSelect) {
  const lectures = await db.select().from(lecturesTable).where(eq(lecturesTable.chapterId, chapter.id));
  const totalLectures = lectures.length;
  const completedLectures = lectures.filter(l => l.lectureCompleted).length;
  const totalMinutes = lectures.reduce((sum, l) => sum + l.durationMinutes, 0);
  const completedMinutes = lectures.filter(l => l.lectureCompleted).reduce((sum, l) => sum + l.durationMinutes, 0);

  const homeworkProgress = totalLectures > 0
    ? (lectures.filter(l => l.homeworkCompleted).length / totalLectures) * 100 : 0;
  const notesProgress = totalLectures > 0
    ? (lectures.filter(l => l.notesCompleted).length / totalLectures) * 100 : 0;
  const pyqProgress = totalLectures > 0
    ? (lectures.filter(l => l.pyqPracticed).length / totalLectures) * 100 : 0;

  const completedLectureIds = lectures.filter(l => l.lectureCompleted).map(l => l.id);
  let revisionProgress = 0;
  if (completedLectureIds.length > 0) {
    const allRevisions = await db.select().from(revisionsTable)
      .where(sql`${revisionsTable.lectureId} = ANY(ARRAY[${sql.join(completedLectureIds.map(id => sql`${id}`), sql`, `)}])`);
    const completedRevisions = allRevisions.filter(r => r.completed).length;
    revisionProgress = allRevisions.length > 0 ? (completedRevisions / allRevisions.length) * 100 : 0;
  }

  const completionPct = totalLectures > 0 ? (completedLectures / totalLectures) * 100 : 0;
  const masteryScore = (completionPct * 0.4) + (homeworkProgress * 0.2) + (notesProgress * 0.2) + (pyqProgress * 0.15) + (revisionProgress * 0.05);

  return {
    ...chapter,
    totalLectures,
    completedLectures,
    totalMinutes,
    completedMinutes,
    homeworkProgress,
    notesProgress,
    pyqProgress,
    revisionProgress,
    masteryScore: Math.round(masteryScore * 10) / 10,
  };
}

router.get("/chapters", async (req, res) => {
  const params = ListChaptersQueryParams.parse(req.query);
  const chapters = params.subjectId
    ? await db.select().from(chaptersTable).where(eq(chaptersTable.subjectId, params.subjectId)).orderBy(chaptersTable.order, chaptersTable.name)
    : await db.select().from(chaptersTable).orderBy(chaptersTable.order, chaptersTable.name);
  const enriched = await Promise.all(chapters.map(enrichChapter));
  res.json(enriched);
});

router.post("/chapters", async (req, res) => {
  const body = CreateChapterBody.parse(req.body);
  const [chapter] = await db.insert(chaptersTable).values({
    subjectId: body.subjectId,
    name: body.name,
    order: body.order ?? 0,
  }).returning();
  const enriched = await enrichChapter(chapter);
  res.status(201).json(enriched);
});

router.get("/chapters/:id", async (req, res) => {
  const { id } = GetChapterParams.parse({ id: Number(req.params.id) });
  const rows = await db.select().from(chaptersTable).where(eq(chaptersTable.id, id));
  if (!rows[0]) {
    res.status(404).json({ error: "Chapter not found" });
    return;
  }
  const enriched = await enrichChapter(rows[0]);
  res.json(enriched);
});

router.patch("/chapters/:id", async (req, res) => {
  const { id } = UpdateChapterParams.parse({ id: Number(req.params.id) });
  const body = UpdateChapterBody.parse(req.body);
  const updates: Partial<typeof chaptersTable.$inferInsert> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.order !== undefined) updates.order = body.order;
  const rows = await db.update(chaptersTable).set(updates).where(eq(chaptersTable.id, id)).returning();
  if (!rows[0]) {
    res.status(404).json({ error: "Chapter not found" });
    return;
  }
  const enriched = await enrichChapter(rows[0]);
  res.json(enriched);
});

router.delete("/chapters/:id", async (req, res) => {
  const { id } = DeleteChapterParams.parse({ id: Number(req.params.id) });
  await db.delete(chaptersTable).where(eq(chaptersTable.id, id));
  res.status(204).end();
});

export default router;
