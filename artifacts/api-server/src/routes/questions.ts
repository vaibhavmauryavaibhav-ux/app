import { Router } from "express";
import { db, questionStatsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  ListQuestionStatsQueryParams,
  UpsertQuestionStatParams,
  UpsertQuestionStatBody,
} from "@workspace/api-zod";

const router = Router();

function computeCompletion(stat: typeof questionStatsTable.$inferSelect) {
  const total = stat.dppSolved + stat.moduleSolved + stat.pyqSolved + stat.mockSolved;
  // Simple heuristic: assume 100 questions target per chapter type
  const completionPercent = Math.min(100, (total / 100) * 100);
  return { ...stat, completionPercent };
}

router.get("/questions", async (req, res) => {
  const params = ListQuestionStatsQueryParams.parse(req.query);
  let rows = await db.select().from(questionStatsTable);
  if (params.subjectId) rows = rows.filter(r => r.subjectId === params.subjectId);
  if (params.chapterId) rows = rows.filter(r => r.chapterId === params.chapterId);
  res.json(rows.map(computeCompletion));
});

router.put("/questions/:chapterId", async (req, res) => {
  const { chapterId } = UpsertQuestionStatParams.parse({ chapterId: Number(req.params.chapterId) });
  const body = UpsertQuestionStatBody.parse(req.body);

  const existing = await db.select().from(questionStatsTable)
    .where(eq(questionStatsTable.chapterId, chapterId)).limit(1);

  if (existing.length > 0) {
    const updates: Record<string, unknown> = {};
    if (body.dppSolved !== undefined) updates.dppSolved = body.dppSolved;
    if (body.moduleSolved !== undefined) updates.moduleSolved = body.moduleSolved;
    if (body.pyqSolved !== undefined) updates.pyqSolved = body.pyqSolved;
    if (body.mockSolved !== undefined) updates.mockSolved = body.mockSolved;
    const [updated] = await db.update(questionStatsTable)
      .set(updates)
      .where(eq(questionStatsTable.chapterId, chapterId))
      .returning();
    res.json(computeCompletion(updated));
  } else {
    // Need subjectId — get it from body or default to 1
    const [created] = await db.insert(questionStatsTable).values({
      chapterId,
      subjectId: 1,
      dppSolved: body.dppSolved ?? 0,
      moduleSolved: body.moduleSolved ?? 0,
      pyqSolved: body.pyqSolved ?? 0,
      mockSolved: body.mockSolved ?? 0,
    }).returning();
    res.json(computeCompletion(created));
  }
});

export default router;
