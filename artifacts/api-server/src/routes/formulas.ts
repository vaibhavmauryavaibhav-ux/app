import { Router } from "express";
import { db, formulasTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  ListFormulasQueryParams,
  CreateFormulaBody,
  UpdateFormulaParams,
  UpdateFormulaBody,
  DeleteFormulaParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/formulas", async (req, res) => {
  const params = ListFormulasQueryParams.parse(req.query);
  let rows = await db.select().from(formulasTable).orderBy(formulasTable.subjectId, formulasTable.chapterId, formulasTable.createdAt);
  if (params.subjectId) rows = rows.filter(f => f.subjectId === params.subjectId);
  if (params.chapterId) rows = rows.filter(f => f.chapterId === params.chapterId);
  if (params.search) {
    const q = params.search.toLowerCase();
    rows = rows.filter(f =>
      f.title.toLowerCase().includes(q) ||
      f.content.toLowerCase().includes(q) ||
      (f.tags ?? "").toLowerCase().includes(q)
    );
  }
  res.json(rows);
});

router.post("/formulas", async (req, res) => {
  const body = CreateFormulaBody.parse(req.body);
  const [formula] = await db.insert(formulasTable).values({
    subjectId: body.subjectId,
    chapterId: body.chapterId,
    title: body.title,
    content: body.content,
    tags: body.tags ?? null,
  }).returning();
  res.status(201).json(formula);
});

router.patch("/formulas/:id", async (req, res) => {
  const { id } = UpdateFormulaParams.parse({ id: Number(req.params.id) });
  const body = UpdateFormulaBody.parse(req.body);
  const updates: Record<string, unknown> = {};
  if (body.title !== undefined) updates.title = body.title;
  if (body.content !== undefined) updates.content = body.content;
  if (body.tags !== undefined) updates.tags = body.tags;
  const rows = await db.update(formulasTable).set(updates).where(eq(formulasTable.id, id)).returning();
  if (!rows[0]) {
    res.status(404).json({ error: "Formula not found" });
    return;
  }
  res.json(rows[0]);
});

router.delete("/formulas/:id", async (req, res) => {
  const { id } = DeleteFormulaParams.parse({ id: Number(req.params.id) });
  await db.delete(formulasTable).where(eq(formulasTable.id, id));
  res.status(204).end();
});

export default router;
