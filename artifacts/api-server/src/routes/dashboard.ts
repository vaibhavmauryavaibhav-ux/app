import { Router } from "express";
import { db, subjectsTable, chaptersTable, lecturesTable, revisionsTable, completionLogTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { GetAnalyticsQueryParams, GetSubjectDashboardParams } from "@workspace/api-zod";
import { enrichChapter } from "./chapters";

const router = Router();

function toDateStr(d: Date) {
  return d.toISOString().split("T")[0];
}

function addDays(d: Date, n: number) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

function revisionStatus(r: { completed: boolean; dueDate: Date | string }, today: Date): string {
  if (r.completed) return "completed";
  const due = new Date(r.dueDate); due.setHours(0, 0, 0, 0);
  if (due < today) return "overdue";
  if (due.getTime() === today.getTime()) return "due_today";
  return "upcoming";
}

// ── SUMMARY ──────────────────────────────────────────────────────────────────
router.get("/dashboard/summary", async (req, res) => {
  const [subjects, lectures, revisions, logs] = await Promise.all([
    db.select().from(subjectsTable),
    db.select().from(lecturesTable),
    db.select().from(revisionsTable),
    db.select().from(completionLogTable),
  ]);

  const totalLectures = lectures.length;
  const completedLectures = lectures.filter(l => l.lectureCompleted).length;
  const remainingLectures = totalLectures - completedLectures;

  const totalMinutes = lectures.reduce((s, l) => s + l.durationMinutes, 0);
  const studiedMinutes = lectures.filter(l => l.lectureCompleted).reduce((s, l) => s + l.durationMinutes, 0);
  const totalHours = totalMinutes / 60;
  const studiedHours = studiedMinutes / 60;

  const today = new Date(); today.setHours(0, 0, 0, 0);

  const totalRevisionsDue = revisions.filter(r => {
    if (r.completed) return false;
    const d = new Date(r.dueDate); d.setHours(0, 0, 0, 0);
    return d <= today;
  }).length;

  const completionDays = new Set(logs.map(l => toDateStr(new Date(l.completedAt))));
  let streak = 0;
  const checkDay = new Date(today);
  while (completionDays.has(toDateStr(checkDay))) {
    streak++;
    checkDay.setDate(checkDay.getDate() - 1);
  }

  const todayTasks = revisions.filter(r => {
    if (r.completed) return false;
    const d = new Date(r.dueDate); d.setHours(0, 0, 0, 0);
    return d.getTime() === today.getTime();
  }).length + Math.min(remainingLectures, 3);

  const overdueRevisions = revisions.filter(r => {
    if (r.completed) return false;
    const d = new Date(r.dueDate); d.setHours(0, 0, 0, 0);
    return d < today;
  }).length;
  const backlogCount = remainingLectures + overdueRevisions;

  const completionPct = totalLectures > 0 ? (completedLectures / totalLectures) * 100 : 0;
  const revCompletionPct = revisions.length > 0
    ? (revisions.filter(r => r.completed).length / revisions.length) * 100 : 0;
  const jeeReadinessScore = Math.round((completionPct * 0.6) + (revCompletionPct * 0.4));

  const logsLast7 = logs.filter(l => new Date(l.completedAt) >= addDays(today, -7));
  const lecturesLast7 = logsLast7.filter(l => l.entityType === "lecture").length;
  const avgPerDay = lecturesLast7 / 7;
  const avgMinPerLecture = totalLectures > 0 ? totalMinutes / totalLectures : 90;
  const avgHoursPerDay = avgPerDay * avgMinPerLecture / 60;
  const expectedCompletionDate = avgPerDay > 0
    ? toDateStr(addDays(today, Math.ceil(remainingLectures / avgPerDay)))
    : null;

  const subjectBreakdown = await Promise.all(subjects.map(async (s) => {
    const sLectures = lectures.filter(l => l.subjectId === s.id);
    const sCompleted = sLectures.filter(l => l.lectureCompleted);
    const lectureIds = new Set(sLectures.map(l => l.id));
    const sRevisions = revisions.filter(r => lectureIds.has(r.lectureId));
    const sDue = sRevisions.filter(r => {
      if (r.completed) return false;
      const d = new Date(r.dueDate); d.setHours(0, 0, 0, 0);
      return d <= today;
    }).length;
    return {
      subjectId: s.id,
      name: s.name,
      color: s.color,
      completionPercent: sLectures.length > 0 ? (sCompleted.length / sLectures.length) * 100 : 0,
      completedLectures: sCompleted.length,
      totalLectures: sLectures.length,
      studiedHours: Math.round(sCompleted.reduce((sum, l) => sum + l.durationMinutes, 0) / 60 * 10) / 10,
      totalHours: Math.round(sLectures.reduce((sum, l) => sum + l.durationMinutes, 0) / 60 * 10) / 10,
      backlogCount: sLectures.filter(l => !l.lectureCompleted).length + sDue,
      revisionsDue: sDue,
    };
  }));

  res.json({
    overallCompletionPercent: Math.round(completionPct * 10) / 10,
    totalLectures,
    completedLectures,
    remainingLectures,
    totalHours: Math.round(totalHours * 10) / 10,
    studiedHours: Math.round(studiedHours * 10) / 10,
    remainingHours: Math.round((totalHours - studiedHours) * 10) / 10,
    totalRevisionsdue: totalRevisionsDue,
    studyStreakDays: streak,
    todayTasksCount: todayTasks,
    backlogCount,
    jeeReadinessScore,
    expectedCompletionDate,
    avgHoursPerDay: Math.round(avgHoursPerDay * 10) / 10,
    subjectBreakdown,
  });
});

// ── DAILY COMMAND CENTER ──────────────────────────────────────────────────────
router.get("/dashboard/daily", async (req, res) => {
  const today = new Date(); today.setHours(0, 0, 0, 0);

  const [lectures, revisions] = await Promise.all([
    db.select().from(lecturesTable).orderBy(lecturesTable.createdAt),
    db.select().from(revisionsTable).orderBy(revisionsTable.dueDate),
  ]);

  const lectureMap = Object.fromEntries(lectures.map(l => [l.id, l]));

  const enrichRev = (r: typeof revisions[0]) => ({
    ...r,
    status: revisionStatus(r, today),
    lectureTitle: lectureMap[r.lectureId]?.title ?? null,
  });

  const dueRevisions = revisions
    .filter(r => { const d = new Date(r.dueDate); d.setHours(0,0,0,0); return !r.completed && d.getTime() === today.getTime(); })
    .map(enrichRev);

  const overdueRevisions = revisions
    .filter(r => { const d = new Date(r.dueDate); d.setHours(0,0,0,0); return !r.completed && d < today; })
    .map(enrichRev);

  const toL = (l: typeof lectures[0]) => ({ ...l, revisionCount: 0 });
  const pendingLectures = lectures.filter(l => !l.lectureCompleted).slice(0, 10).map(toL);
  const pendingHomework = lectures.filter(l => l.lectureCompleted && !l.homeworkCompleted).slice(0, 10).map(toL);
  const pendingNotes = lectures.filter(l => l.lectureCompleted && !l.notesCompleted).slice(0, 10).map(toL);
  const pendingPyqs = lectures.filter(l => l.lectureCompleted && !l.pyqPracticed).slice(0, 10).map(toL);

  res.json({
    date: toDateStr(today),
    pendingLectures,
    pendingHomework,
    pendingNotes,
    pendingPyqs,
    dueRevisions,
    overdueRevisions,
    overdueItems: overdueRevisions.length + lectures.filter(l => !l.lectureCompleted).length,
  });
});

// ── BACKLOG ───────────────────────────────────────────────────────────────────
router.get("/dashboard/backlog", async (req, res) => {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const [subjects, lectures, revisions] = await Promise.all([
    db.select().from(subjectsTable),
    db.select().from(lecturesTable),
    db.select().from(revisionsTable),
  ]);

  const pendingLecturesCount = lectures.filter(l => !l.lectureCompleted).length;
  const pendingHomeworkCount = lectures.filter(l => l.lectureCompleted && !l.homeworkCompleted).length;
  const pendingNotesCount = lectures.filter(l => l.lectureCompleted && !l.notesCompleted).length;
  const pendingPyqsCount = lectures.filter(l => l.lectureCompleted && !l.pyqPracticed).length;
  const pendingRevisionsCount = revisions.filter(r => {
    if (r.completed) return false;
    const d = new Date(r.dueDate); d.setHours(0,0,0,0);
    return d <= today;
  }).length;

  const totalBacklog = pendingLecturesCount + pendingHomeworkCount + pendingNotesCount + pendingPyqsCount + pendingRevisionsCount;
  const totalTasks = lectures.length * 5 + revisions.length;
  const backlogPercent = totalTasks > 0 ? (totalBacklog / totalTasks) * 100 : 0;
  const estimatedDaysToClear = totalBacklog > 0 ? Math.ceil(totalBacklog / 10) : 0;

  const backlogBySubject = subjects.map(s => {
    const sLectures = lectures.filter(l => l.subjectId === s.id);
    const sBacklog = sLectures.filter(l => !l.lectureCompleted).length +
      sLectures.filter(l => l.lectureCompleted && !l.homeworkCompleted).length +
      sLectures.filter(l => l.lectureCompleted && !l.notesCompleted).length +
      sLectures.filter(l => l.lectureCompleted && !l.pyqPracticed).length;
    const sTasks = sLectures.length * 4;
    return {
      subjectId: s.id,
      name: s.name,
      backlogCount: sBacklog,
      backlogPercent: sTasks > 0 ? Math.round((sBacklog / sTasks) * 100 * 10) / 10 : 0,
    };
  });

  res.json({
    totalBacklog,
    backlogPercent: Math.round(backlogPercent * 10) / 10,
    estimatedDaysToClear,
    pendingLecturesCount,
    pendingHomeworkCount,
    pendingNotesCount,
    pendingPyqsCount,
    pendingRevisionsCount,
    backlogBySubject,
  });
});

// ── ANALYTICS ─────────────────────────────────────────────────────────────────
router.get("/dashboard/analytics", async (req, res) => {
  const params = GetAnalyticsQueryParams.parse(req.query);
  const period = params.period ?? "month";

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const startDate = period === "week" ? addDays(today, -7)
    : period === "month" ? addDays(today, -30)
    : addDays(today, -365);

  const [logs, revisions] = await Promise.all([
    db.select().from(completionLogTable),
    db.select().from(revisionsTable),
  ]);

  const filteredLogs = logs.filter(l => new Date(l.completedAt) >= startDate);
  const days = Math.max(1, Math.ceil((today.getTime() - startDate.getTime()) / 86400000));
  const trendDays = Array.from({ length: days }, (_, i) => toDateStr(addDays(startDate, i)));

  const lecturesByDay = new Map<string, number>();
  filteredLogs.filter(l => l.entityType === "lecture").forEach(l => {
    const d = toDateStr(new Date(l.completedAt));
    lecturesByDay.set(d, (lecturesByDay.get(d) ?? 0) + 1);
  });

  const revCompletedByDay = new Map<string, number>();
  revisions.filter(r => r.completed && r.completedAt && new Date(r.completedAt) >= startDate).forEach(r => {
    const d = toDateStr(new Date(r.completedAt!));
    revCompletedByDay.set(d, (revCompletedByDay.get(d) ?? 0) + 1);
  });

  let cumLectures = 0;
  const lectureCompletionTrend = trendDays.map(d => {
    cumLectures += lecturesByDay.get(d) ?? 0;
    return { date: d, value: cumLectures };
  });

  const studyHoursTrend = trendDays.map(d => ({
    date: d,
    value: Math.round((lecturesByDay.get(d) ?? 0) * 1.5 * 10) / 10,
  }));

  const revisionTrend = trendDays.map(d => ({
    date: d,
    value: revCompletedByDay.get(d) ?? 0,
  }));

  const weekCount = Math.min(Math.ceil(days / 7), 12);
  const weeklyProgress = Array.from({ length: weekCount }, (_, w) => {
    const weekStart = addDays(startDate, w * 7);
    const weekDays = Array.from({ length: 7 }, (_, i) => toDateStr(addDays(weekStart, i)));
    const lc = weekDays.reduce((s, d) => s + (lecturesByDay.get(d) ?? 0), 0);
    const rc = weekDays.reduce((s, d) => s + (revCompletedByDay.get(d) ?? 0), 0);
    return {
      week: toDateStr(weekStart),
      lecturesCompleted: lc,
      hoursStudied: Math.round(lc * 1.5 * 10) / 10,
      revisionsCompleted: rc,
    };
  });

  const heatmapStart = addDays(today, -364);
  const heatmap = new Map<string, number>();
  logs.filter(l => new Date(l.completedAt) >= heatmapStart).forEach(l => {
    const d = toDateStr(new Date(l.completedAt));
    heatmap.set(d, (heatmap.get(d) ?? 0) + 1);
  });
  const heatmapData = Array.from(heatmap.entries()).map(([date, count]) => ({ date, count }));

  res.json({ lectureCompletionTrend, studyHoursTrend, revisionTrend, weeklyProgress, heatmapData });
});

// ── SUBJECT DASHBOARD ─────────────────────────────────────────────────────────
router.get("/dashboard/subject/:subjectId", async (req, res) => {
  const { subjectId } = GetSubjectDashboardParams.parse({ subjectId: Number(req.params.subjectId) });

  const subjectRows = await db.select().from(subjectsTable).where(eq(subjectsTable.id, subjectId));
  if (!subjectRows[0]) {
    res.status(404).json({ error: "Subject not found" });
    return;
  }
  const subject = subjectRows[0];

  const [rawChapters, lectures, revisions] = await Promise.all([
    db.select().from(chaptersTable).where(eq(chaptersTable.subjectId, subjectId)).orderBy(chaptersTable.order),
    db.select().from(lecturesTable).where(eq(lecturesTable.subjectId, subjectId)),
    db.select().from(revisionsTable),
  ]);

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const chapters = await Promise.all(rawChapters.map(enrichChapter));

  const completedLectures = lectures.filter(l => l.lectureCompleted);
  const hoursStudied = completedLectures.reduce((s, l) => s + l.durationMinutes, 0) / 60;
  const totalMinutes = lectures.reduce((s, l) => s + l.durationMinutes, 0);
  const lectureIds = new Set(lectures.map(l => l.id));

  const subjectRevisions = revisions.filter(r => lectureIds.has(r.lectureId));
  const revisionCount = subjectRevisions.filter(r => {
    if (r.completed) return false;
    const d = new Date(r.dueDate); d.setHours(0, 0, 0, 0);
    return d <= today;
  }).length;

  const completionPercent = lectures.length > 0 ? (completedLectures.length / lectures.length) * 100 : 0;
  const weakChapters = chapters.filter(c => c.masteryScore < 40).slice(0, 5);
  const strongChapters = chapters.filter(c => c.masteryScore >= 70).slice(0, 5);

  res.json({
    subject,
    completionPercent: Math.round(completionPercent * 10) / 10,
    hoursStudied: Math.round(hoursStudied * 10) / 10,
    hoursRemaining: Math.round((totalMinutes / 60 - hoursStudied) * 10) / 10,
    backlogCount: lectures.filter(l => !l.lectureCompleted).length + revisionCount,
    revisionCount,
    weakChapters,
    strongChapters,
    chapters,
  });
});

export default router;
