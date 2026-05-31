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

// ── SUBJECT AUTO-DETECT MAP ──────────────────────────────────────────────────
const CHAPTER_SUBJECT_MAP: Record<string, string> = {
  // Physics
  "Electrostatics": "Physics",
  "Current Electricity": "Physics",
  "Moving Charges and Magnetism": "Physics",
  "Magnetism and Matter": "Physics",
  "Electromagnetic Induction": "Physics",
  "Alternating Current": "Physics",
  "Electromagnetic Waves": "Physics",
  "Ray Optics": "Physics",
  "Wave Optics": "Physics",
  "Dual Nature of Radiation and Matter": "Physics",
  "Atoms": "Physics",
  "Nuclei": "Physics",
  "Semiconductor Electronics": "Physics",
  "Communication Systems": "Physics",
  "Kinematics": "Physics",
  "Laws of Motion": "Physics",
  "Work Energy and Power": "Physics",
  "Work Energy Power": "Physics",
  "System of Particles and Rotational Motion": "Physics",
  "Gravitation": "Physics",
  "Mechanical Properties of Solids": "Physics",
  "Mechanical Properties of Fluids": "Physics",
  "Thermal Properties of Matter": "Physics",
  "Thermodynamics": "Physics",
  "Kinetic Theory": "Physics",
  "Oscillations": "Physics",
  "Waves": "Physics",
  "Units and Measurements": "Physics",
  "Motion in a Plane": "Physics",
  "Motion in a Straight Line": "Physics",
  "Physical World": "Physics",
  "Electric Charges and Fields": "Physics",
  "Electrostatic Potential and Capacitance": "Physics",
  "Magnetism": "Physics",
  "Rotational Motion": "Physics",
  "Centre of Mass": "Physics",
  "Fluid Mechanics": "Physics",
  "Heat and Thermodynamics": "Physics",

  // Chemistry
  "Solutions": "Chemistry",
  "Chemical Kinetics": "Chemistry",
  "Surface Chemistry": "Chemistry",
  "Isolation of Elements": "Chemistry",
  "General Principles and Processes": "Chemistry",
  "p-Block Elements": "Chemistry",
  "p Block Elements": "Chemistry",
  "d and f Block Elements": "Chemistry",
  "d-Block and f-Block Elements": "Chemistry",
  "Coordination Compounds": "Chemistry",
  "Haloalkanes and Haloarenes": "Chemistry",
  "Alcohols Phenols and Ethers": "Chemistry",
  "Alcohols": "Chemistry",
  "Phenols": "Chemistry",
  "Ethers": "Chemistry",
  "Aldehydes Ketones and Carboxylic Acids": "Chemistry",
  "Aldehydes": "Chemistry",
  "Ketones": "Chemistry",
  "Carboxylic Acids": "Chemistry",
  "Amines": "Chemistry",
  "Biomolecules": "Chemistry",
  "Polymers": "Chemistry",
  "Chemistry in Everyday Life": "Chemistry",
  "Solid State": "Chemistry",
  "Some Basic Concepts of Chemistry": "Chemistry",
  "Some Basic Concepts": "Chemistry",
  "Structure of Atom": "Chemistry",
  "Classification of Elements and Periodicity": "Chemistry",
  "Chemical Bonding and Molecular Structure": "Chemistry",
  "Chemical Bonding": "Chemistry",
  "States of Matter": "Chemistry",
  "Equilibrium": "Chemistry",
  "Redox Reactions": "Chemistry",
  "Hydrogen": "Chemistry",
  "s-Block Elements": "Chemistry",
  "s Block Elements": "Chemistry",
  "Some p-Block Elements": "Chemistry",
  "Environmental Chemistry": "Chemistry",
  "Hydrocarbons": "Chemistry",
  "Organic Chemistry": "Chemistry",
  "GOC": "Chemistry",
  "General Organic Chemistry": "Chemistry",
  "Mole Concept": "Chemistry",
  "Atomic Structure": "Chemistry",
  "Ionic Equilibrium": "Chemistry",
  "Chemical Equilibrium": "Chemistry",
  "Thermochemistry": "Chemistry",
  "Electrochemistry": "Chemistry",

  // Mathematics
  "Relations and Functions": "Mathematics",
  "Inverse Trigonometric Functions": "Mathematics",
  "Inverse Trigonometry": "Mathematics",
  "Matrices": "Mathematics",
  "Determinants": "Mathematics",
  "Continuity and Differentiability": "Mathematics",
  "Application of Derivatives": "Mathematics",
  "Applications of Derivatives": "Mathematics",
  "Integrals": "Mathematics",
  "Application of Integrals": "Mathematics",
  "Applications of Integrals": "Mathematics",
  "Differential Equations": "Mathematics",
  "Vector Algebra": "Mathematics",
  "Three Dimensional Geometry": "Mathematics",
  "3D Geometry": "Mathematics",
  "Linear Programming": "Mathematics",
  "Probability": "Mathematics",
  "Sets": "Mathematics",
  "Relations": "Mathematics",
  "Functions": "Mathematics",
  "Complex Numbers and Quadratic Equations": "Mathematics",
  "Complex Numbers": "Mathematics",
  "Quadratic Equations": "Mathematics",
  "Sequences and Series": "Mathematics",
  "Permutations and Combinations": "Mathematics",
  "Binomial Theorem": "Mathematics",
  "Straight Lines": "Mathematics",
  "Conic Sections": "Mathematics",
  "Limits and Derivatives": "Mathematics",
  "Limits": "Mathematics",
  "Derivatives": "Mathematics",
  "Continuity": "Mathematics",
  "Mathematical Induction": "Mathematics",
  "Mathematical Reasoning": "Mathematics",
  "Statistics": "Mathematics",
  "Trigonometry": "Mathematics",
  "Trigonometric Functions": "Mathematics",
  "Heights and Distances": "Mathematics",
  "Coordinate Geometry": "Mathematics",
  "Integration": "Mathematics",
  "Differentiation": "Mathematics",
  "Calculus": "Mathematics",
  "Algebra": "Mathematics",
  "Logarithms": "Mathematics",
  "Parabola": "Mathematics",
  "Ellipse": "Mathematics",
  "Hyperbola": "Mathematics",
  "Circle": "Mathematics",
  "Circles": "Mathematics",
};

function detectSubject(chapterName: string): string | null {
  for (const [key, subject] of Object.entries(CHAPTER_SUBJECT_MAP)) {
    if (chapterName.toLowerCase().includes(key.toLowerCase())) return subject;
  }
  return null;
}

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
  const { rawText } = body;
  const subjectNameInput = body.subjectName;

  const lines = rawText.split("\n").map(l => l.trim()).filter(Boolean);

  // Build per-subject insertion maps
  // If subjectName is "auto", detect per chapter; otherwise force all to subjectName
  const autoDetect = !subjectNameInput || subjectNameInput === "auto";

  // Collect subject names we need
  const subjectNamesNeeded = new Set<string>();
  const parsedLines: Array<{ parsed: ParsedLecture; resolvedSubject: string }> = [];

  for (const line of lines) {
    const parsed = parseLectureTitle(line);
    if (!parsed) continue;
    let resolvedSubject: string;
    if (autoDetect) {
      resolvedSubject = detectSubject(parsed.chapterName) ?? "Physics";
    } else {
      resolvedSubject = subjectNameInput;
    }
    subjectNamesNeeded.add(resolvedSubject);
    parsedLines.push({ parsed, resolvedSubject });
  }

  // Ensure all needed subjects exist
  const colorMap: Record<string, string> = {
    Physics: "#3b82f6",
    Chemistry: "#10b981",
    Mathematics: "#f59e0b",
  };
  const subjectMap = new Map<string, typeof subjectsTable.$inferSelect>();
  for (const sName of subjectNamesNeeded) {
    const existing = await db.select().from(subjectsTable).where(eq(subjectsTable.name, sName));
    if (existing[0]) {
      subjectMap.set(sName, existing[0]);
    } else {
      const [inserted] = await db.insert(subjectsTable).values({
        name: sName,
        color: colorMap[sName] ?? "#6366f1",
      }).returning();
      subjectMap.set(sName, inserted);
    }
  }

  // Build chapter maps per subject
  const chapterMapBySubject = new Map<string, Map<string, typeof chaptersTable.$inferSelect>>();
  for (const sName of subjectNamesNeeded) {
    const subject = subjectMap.get(sName)!;
    const existingChapters = await db.select().from(chaptersTable).where(eq(chaptersTable.subjectId, subject.id));
    const cMap = new Map<string, typeof chaptersTable.$inferSelect>();
    existingChapters.forEach(ch => cMap.set(ch.name, ch));
    chapterMapBySubject.set(sName, cMap);
  }

  const chaptersCreatedSet = new Set<string>();
  let lecturesCreated = 0;
  let totalMinutes = 0;

  for (const { parsed, resolvedSubject } of parsedLines) {
    const { chapterName, lectureNumber, title, durationMinutes,
      dppAvailable, isExtraLecture, isRescheduled, isHomeworkDiscussion, isRecorded } = parsed;

    const subject = subjectMap.get(resolvedSubject)!;
    const cMap = chapterMapBySubject.get(resolvedSubject)!;

    let chapter = cMap.get(chapterName);
    if (!chapter) {
      const allExisting = await db.select().from(chaptersTable).where(eq(chaptersTable.subjectId, subject.id));
      const [inserted] = await db.insert(chaptersTable).values({
        subjectId: subject.id,
        name: chapterName,
        order: allExisting.length,
      }).returning();
      chapter = inserted;
      cMap.set(chapterName, chapter);
      chaptersCreatedSet.add(`${resolvedSubject}:${chapterName}`);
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

  // Get all affected subjects' chapters
  const allChaptersResult: typeof chaptersTable.$inferSelect[] = [];
  for (const subject of subjectMap.values()) {
    const chs = await db.select().from(chaptersTable).where(eq(chaptersTable.subjectId, subject.id));
    allChaptersResult.push(...chs);
  }
  const enriched = await Promise.all(allChaptersResult.map(enrichChapter));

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
  if ((body as any).questionsDone !== undefined) updates.questionsDone = (body as any).questionsDone;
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
