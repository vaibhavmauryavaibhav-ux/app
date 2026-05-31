import { Router } from "express";
import {
  db,
  subjectsTable,
  chaptersTable,
  lecturesTable,
  revisionsTable,
  formulasTable,
  questionStatsTable,
  settingsTable,
  completionLogTable,
  dailyLogsTable,
  eloHistoryTable,
  calendarTasksTable,
} from "@workspace/db";
import { z } from "zod/v4";

const router = Router();

router.get("/export", async (req, res) => {
  const [
    subjects,
    chapters,
    lectures,
    revisions,
    formulas,
    questionStats,
    settings,
    completionLog,
    dailyLogs,
    eloHistory,
    calendarTasks,
  ] = await Promise.all([
    db.select().from(subjectsTable),
    db.select().from(chaptersTable),
    db.select().from(lecturesTable),
    db.select().from(revisionsTable),
    db.select().from(formulasTable),
    db.select().from(questionStatsTable),
    db.select().from(settingsTable),
    db.select().from(completionLogTable),
    db.select().from(dailyLogsTable),
    db.select().from(eloHistoryTable),
    db.select().from(calendarTasksTable),
  ]);

  res.json({
    version: 2,
    exportedAt: new Date().toISOString(),
    subjects,
    chapters,
    lectures,
    revisions,
    formulas,
    questionStats,
    settings,
    completionLog,
    dailyLogs,
    eloHistory,
    calendarTasks,
  });
});

router.post("/import-data", async (req, res) => {
  const body = req.body as {
    version?: number;
    subjects?: any[];
    chapters?: any[];
    lectures?: any[];
    revisions?: any[];
    formulas?: any[];
    questionStats?: any[];
    settings?: any[];
    completionLog?: any[];
    dailyLogs?: any[];
    eloHistory?: any[];
    calendarTasks?: any[];
  };

  try {
    await db.transaction(async (tx) => {
      if (body.subjects?.length) {
        await tx.delete(subjectsTable);
        for (const s of body.subjects) {
          await tx.insert(subjectsTable).values(s).onConflictDoNothing();
        }
      }

      if (body.chapters?.length) {
        await tx.delete(chaptersTable);
        for (const c of body.chapters) {
          await tx.insert(chaptersTable).values(c).onConflictDoNothing();
        }
      }

      if (body.lectures?.length) {
        await tx.delete(lecturesTable);
        for (const l of body.lectures) {
          await tx.insert(lecturesTable).values(l).onConflictDoNothing();
        }
      }

      if (body.revisions?.length) {
        await tx.delete(revisionsTable);
        for (const r of body.revisions) {
          await tx.insert(revisionsTable).values(r).onConflictDoNothing();
        }
      }

      if (body.formulas?.length) {
        await tx.delete(formulasTable);
        for (const f of body.formulas) {
          await tx.insert(formulasTable).values(f).onConflictDoNothing();
        }
      }

      if (body.questionStats?.length) {
        await tx.delete(questionStatsTable);
        for (const q of body.questionStats) {
          await tx.insert(questionStatsTable).values(q).onConflictDoNothing();
        }
      }

      if (body.dailyLogs?.length) {
        await tx.delete(dailyLogsTable);
        for (const d of body.dailyLogs) {
          await tx.insert(dailyLogsTable).values(d).onConflictDoNothing();
        }
      }

      if (body.eloHistory?.length) {
        await tx.delete(eloHistoryTable);
        for (const e of body.eloHistory) {
          await tx.insert(eloHistoryTable).values(e).onConflictDoNothing();
        }
      }

      if (body.calendarTasks?.length) {
        await tx.delete(calendarTasksTable);
        for (const t of body.calendarTasks) {
          await tx.insert(calendarTasksTable).values(t).onConflictDoNothing();
        }
      }

      if (body.settings?.[0]) {
        const s = body.settings[0];
        const existing = await tx.select().from(settingsTable).limit(1);
        if (existing.length > 0) {
          await tx.update(settingsTable).set({
            theme: s.theme,
            sidebarCollapsed: s.sidebarCollapsed,
            targetDate: s.targetDate ? new Date(s.targetDate) : null,
            dailyStudyGoalHours: s.dailyStudyGoalHours,
            currentElo: s.currentElo ?? 1200,
            monthlyEloMinTarget: s.monthlyEloMinTarget ?? 1100,
            monthlyEloMaxTarget: s.monthlyEloMaxTarget ?? 1500,
          });
        }
      }
    });

    res.json({ success: true, message: "Data imported successfully" });
  } catch (err) {
    res.status(400).json({ error: "Import failed", details: String(err) });
  }
});

export default router;
