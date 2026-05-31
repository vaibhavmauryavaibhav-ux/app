import { Router } from "express";
import { db, dailyLogsTable, eloHistoryTable, settingsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { z } from "zod";

const router = Router();

const DailyLogInput = z.object({
  date: z.string().optional(),
  sleepHours: z.number().min(0).max(24),
  focusedHours: z.number().min(0).max(24),
  lecturesTaken: z.number().int().min(0),
  questionsDone: z.number().int().min(0),
  meditationDone: z.boolean(),
  exerciseDone: z.boolean(),
});

function computeEloDelta(data: {
  focusedHours: number;
  questionsDone: number;
  meditationDone: boolean;
  exerciseDone: boolean;
}) {
  const { focusedHours, questionsDone, meditationDone, exerciseDone } = data;

  let delta = 0;
  const reasons: string[] = [];
  let failCount = 0;

  // Study hours
  if (focusedHours >= 10) {
    delta += 40;
    reasons.push("+40 (10h+ study)");
  } else if (focusedHours >= 8) {
    delta += 25;
    reasons.push("+25 (8h+ study)");
  } else if (focusedHours >= 6) {
    delta += 15;
    reasons.push("+15 (6h study)");
  } else {
    delta -= 25;
    failCount++;
    reasons.push("-25 (study < 6h)");
  }

  // Meditation
  if (meditationDone) {
    delta += 10;
    reasons.push("+10 (meditation)");
  } else {
    delta -= 15;
    failCount++;
    reasons.push("-15 (no meditation)");
  }

  // Exercise
  if (exerciseDone) {
    delta += 10;
    reasons.push("+10 (exercise)");
  } else {
    delta -= 15;
    failCount++;
    reasons.push("-15 (no exercise)");
  }

  // Questions
  if (questionsDone > 30) {
    delta += 20;
    reasons.push("+20 (30+ questions)");
  } else if (questionsDone > 0) {
    delta += 10;
    reasons.push("+10 (questions done)");
  } else {
    delta -= 20;
    failCount++;
    reasons.push("-20 (no questions)");
  }

  // Multiple failure penalty
  if (failCount >= 4) {
    delta -= 100;
    reasons.push("-100 (4x failure HEAVY DEDUCTION)");
  } else if (failCount >= 3) {
    delta -= 50;
    reasons.push("-50 (3x failure penalty)");
  } else if (failCount >= 2) {
    delta -= 30;
    reasons.push("-30 (2x failure penalty)");
  }

  return { delta, reason: reasons.join(", ") };
}

async function getOrCreateSettings() {
  const existing = await db.select().from(settingsTable).limit(1);
  if (existing.length > 0) return existing[0];
  const [created] = await db.insert(settingsTable).values({}).returning();
  return created;
}

router.get("/daily-log", async (req, res) => {
  const dateStr = (req.query.date as string) || new Date().toISOString().split("T")[0];
  const rows = await db.select().from(dailyLogsTable).where(eq(dailyLogsTable.date, dateStr));
  res.json(rows[0] ?? null);
});

router.get("/daily-log/history", async (req, res) => {
  const limit = Number(req.query.limit ?? 30);
  const rows = await db.select().from(dailyLogsTable).orderBy(desc(dailyLogsTable.date)).limit(limit);
  res.json(rows);
});

router.post("/daily-log", async (req, res) => {
  const body = DailyLogInput.parse(req.body);
  const dateStr = body.date || new Date().toISOString().split("T")[0];

  const { delta, reason } = computeEloDelta(body);

  const existing = await db.select().from(dailyLogsTable).where(eq(dailyLogsTable.date, dateStr));
  let log;

  if (existing.length > 0) {
    const oldDelta = existing[0].eloDelta;
    const [updated] = await db.update(dailyLogsTable).set({
      sleepHours: body.sleepHours,
      focusedHours: body.focusedHours,
      lecturesTaken: body.lecturesTaken,
      questionsDone: body.questionsDone,
      meditationDone: body.meditationDone,
      exerciseDone: body.exerciseDone,
      eloDelta: delta,
    }).where(eq(dailyLogsTable.date, dateStr)).returning();
    log = updated;

    const settings = await getOrCreateSettings();
    const newElo = Math.max(100, settings.currentElo - oldDelta + delta);
    await db.update(settingsTable).set({ currentElo: newElo }).where(eq(settingsTable.id, settings.id));

    const eloRows = await db.select().from(eloHistoryTable).where(eq(eloHistoryTable.date, dateStr));
    if (eloRows.length > 0) {
      await db.update(eloHistoryTable).set({ eloValue: newElo, delta, reason }).where(eq(eloHistoryTable.date, dateStr));
    }
  } else {
    const [inserted] = await db.insert(dailyLogsTable).values({
      date: dateStr,
      sleepHours: body.sleepHours,
      focusedHours: body.focusedHours,
      lecturesTaken: body.lecturesTaken,
      questionsDone: body.questionsDone,
      meditationDone: body.meditationDone,
      exerciseDone: body.exerciseDone,
      eloDelta: delta,
    }).returning();
    log = inserted;

    const settings = await getOrCreateSettings();
    const newElo = Math.max(100, settings.currentElo + delta);
    await db.update(settingsTable).set({ currentElo: newElo }).where(eq(settingsTable.id, settings.id));

    await db.insert(eloHistoryTable).values({
      date: dateStr,
      eloValue: newElo,
      delta,
      reason,
    });
  }

  const settings = await getOrCreateSettings();
  res.json({ log, currentElo: settings.currentElo, delta, reason });
});

router.get("/elo", async (req, res) => {
  const settings = await getOrCreateSettings();
  const history = await db.select().from(eloHistoryTable).orderBy(desc(eloHistoryTable.date)).limit(90);
  res.json({
    currentElo: settings.currentElo,
    monthlyEloMinTarget: settings.monthlyEloMinTarget,
    monthlyEloMaxTarget: settings.monthlyEloMaxTarget,
    history,
  });
});

export default router;
