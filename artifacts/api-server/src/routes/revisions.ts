import { Router } from "express";
import { db, revisionsTable, lecturesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  ListRevisionsQueryParams,
  UpdateRevisionParams,
  UpdateRevisionBody,
} from "@workspace/api-zod";

const router = Router();

const REVISION_INTERVALS = [1, 3, 7, 21, 60, 120];

function computeStatus(revision: { completed: boolean; dueDate: Date | string }): string {
  if (revision.completed) return "completed";
  const now = new Date();
  const due = new Date(revision.dueDate);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  if (dueDay < today) return "overdue";
  if (dueDay.getTime() === today.getTime()) return "due_today";
  return "upcoming";
}

export async function createRevisionsForLecture(lectureId: number, completionDate: Date) {
  const existing = await db.select().from(revisionsTable).where(eq(revisionsTable.lectureId, lectureId));
  if (existing.length > 0) return existing;

  const revisions = REVISION_INTERVALS.map((days, index) => {
    const dueDate = new Date(completionDate);
    dueDate.setDate(dueDate.getDate() + days);
    return {
      lectureId,
      revisionNumber: index + 1,
      dueDate,
      completed: false,
    };
  });

  return await db.insert(revisionsTable).values(revisions).returning();
}

router.get("/revisions", async (req, res) => {
  const params = ListRevisionsQueryParams.parse(req.query);
  let rows = await db.select().from(revisionsTable).orderBy(revisionsTable.dueDate);

  if (params.lectureId) rows = rows.filter(r => r.lectureId === params.lectureId);

  const lectures = await db.select({ id: lecturesTable.id, title: lecturesTable.title }).from(lecturesTable);
  const lectureMap = Object.fromEntries(lectures.map(l => [l.id, l.title]));

  const enriched = rows.map(r => ({
    ...r,
    status: computeStatus(r),
    lectureTitle: lectureMap[r.lectureId] ?? null,
  }));

  let filtered = enriched;
  if (params.status) {
    filtered = enriched.filter(r => r.status === params.status);
  } else if (params.dueToday) {
    filtered = enriched.filter(r => r.status === "due_today");
  }

  res.json(filtered);
});

router.patch("/revisions/:id", async (req, res) => {
  const { id } = UpdateRevisionParams.parse({ id: Number(req.params.id) });
  const body = UpdateRevisionBody.parse(req.body);

  const updates: Record<string, unknown> = {};
  if (body.completed !== undefined) {
    updates.completed = body.completed;
    updates.completedAt = body.completed
      ? (body.completedAt ? new Date(body.completedAt) : new Date())
      : null;
  }

  const rows = await db.update(revisionsTable).set(updates).where(eq(revisionsTable.id, id)).returning();
  if (!rows[0]) {
    res.status(404).json({ error: "Revision not found" });
    return;
  }

  res.json({ ...rows[0], status: computeStatus(rows[0]), lectureTitle: null });
});

export default router;
