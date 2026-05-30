import { Router } from "express";
import { db, subjectsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateSubjectBody,
  GetSubjectParams,
  UpdateSubjectParams,
  UpdateSubjectBody,
  DeleteSubjectParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/subjects", async (req, res) => {
  const subjects = await db.select().from(subjectsTable).orderBy(subjectsTable.name);
  res.json(subjects);
});

router.post("/subjects", async (req, res) => {
  const body = CreateSubjectBody.parse(req.body);
  const [subject] = await db.insert(subjectsTable).values({
    name: body.name,
    color: body.color ?? "#6366f1",
  }).returning();
  res.status(201).json(subject);
});

router.get("/subjects/:id", async (req, res) => {
  const { id } = GetSubjectParams.parse({ id: Number(req.params.id) });
  const rows = await db.select().from(subjectsTable).where(eq(subjectsTable.id, id));
  if (!rows[0]) {
    res.status(404).json({ error: "Subject not found" });
    return;
  }
  res.json(rows[0]);
});

router.patch("/subjects/:id", async (req, res) => {
  const { id } = UpdateSubjectParams.parse({ id: Number(req.params.id) });
  const body = UpdateSubjectBody.parse(req.body);
  const updates: Partial<typeof subjectsTable.$inferInsert> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.color !== undefined) updates.color = body.color;
  const rows = await db.update(subjectsTable).set(updates).where(eq(subjectsTable.id, id)).returning();
  if (!rows[0]) {
    res.status(404).json({ error: "Subject not found" });
    return;
  }
  res.json(rows[0]);
});

router.delete("/subjects/:id", async (req, res) => {
  const { id } = DeleteSubjectParams.parse({ id: Number(req.params.id) });
  await db.delete(subjectsTable).where(eq(subjectsTable.id, id));
  res.status(204).end();
});

export default router;
