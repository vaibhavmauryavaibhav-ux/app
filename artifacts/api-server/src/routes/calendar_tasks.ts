import { Router } from "express";
import { db, calendarTasksTable } from "@workspace/db";
import { eq, and, gte, lte } from "drizzle-orm";
import { z } from "zod";

const router = Router();

const CalendarTaskInput = z.object({
  title: z.string().min(1),
  description: z.string().optional().default(""),
  date: z.string(),
  subjectId: z.number().int().nullable().optional(),
  color: z.string().optional().default("#6366f1"),
});

const CalendarTaskUpdate = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  date: z.string().optional(),
  subjectId: z.number().int().nullable().optional(),
  completed: z.boolean().optional(),
  color: z.string().optional(),
});

router.get("/calendar-tasks", async (req, res) => {
  const { month, year, date } = req.query as Record<string, string>;

  let tasks = await db.select().from(calendarTasksTable).orderBy(calendarTasksTable.date);

  if (date) {
    tasks = tasks.filter(t => t.date === date);
  } else if (month && year) {
    const m = month.padStart(2, "0");
    const prefix = `${year}-${m}`;
    tasks = tasks.filter(t => t.date.startsWith(prefix));
  }

  res.json(tasks);
});

router.post("/calendar-tasks", async (req, res) => {
  const body = CalendarTaskInput.parse(req.body);
  const [task] = await db.insert(calendarTasksTable).values({
    title: body.title,
    description: body.description ?? "",
    date: body.date,
    subjectId: body.subjectId ?? null,
    color: body.color ?? "#6366f1",
  }).returning();
  res.status(201).json(task);
});

router.patch("/calendar-tasks/:id", async (req, res) => {
  const id = Number(req.params.id);
  const body = CalendarTaskUpdate.parse(req.body);

  const updates: Record<string, unknown> = {};
  if (body.title !== undefined) updates.title = body.title;
  if (body.description !== undefined) updates.description = body.description;
  if (body.date !== undefined) updates.date = body.date;
  if (body.subjectId !== undefined) updates.subjectId = body.subjectId;
  if (body.completed !== undefined) updates.completed = body.completed;
  if (body.color !== undefined) updates.color = body.color;

  const [updated] = await db.update(calendarTasksTable).set(updates).where(eq(calendarTasksTable.id, id)).returning();
  if (!updated) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  res.json(updated);
});

router.delete("/calendar-tasks/:id", async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(calendarTasksTable).where(eq(calendarTasksTable.id, id));
  res.status(204).end();
});

export default router;
