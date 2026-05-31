import { Router } from "express";
import { db, settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { UpdateSettingsBody } from "@workspace/api-zod";

const router = Router();

async function getOrCreateSettings() {
  const existing = await db.select().from(settingsTable).limit(1);
  if (existing.length > 0) return existing[0];
  const [created] = await db.insert(settingsTable).values({
    theme: "dark",
    sidebarCollapsed: false,
    dailyStudyGoalHours: 6,
    currentElo: 1200,
    monthlyEloMinTarget: 1100,
    monthlyEloMaxTarget: 1500,
  }).returning();
  return created;
}

router.get("/settings", async (req, res) => {
  const settings = await getOrCreateSettings();
  res.json(settings);
});

router.put("/settings", async (req, res) => {
  const body = UpdateSettingsBody.parse(req.body);
  const settings = await getOrCreateSettings();
  const updates: Record<string, unknown> = {};
  if (body.theme !== undefined) updates.theme = body.theme;
  if (body.sidebarCollapsed !== undefined) updates.sidebarCollapsed = body.sidebarCollapsed;
  if (body.targetDate !== undefined) updates.targetDate = body.targetDate ? new Date(body.targetDate) : null;
  if (body.dailyStudyGoalHours !== undefined) updates.dailyStudyGoalHours = body.dailyStudyGoalHours;
  if ((body as any).currentElo !== undefined) updates.currentElo = (body as any).currentElo;
  if ((body as any).monthlyEloMinTarget !== undefined) updates.monthlyEloMinTarget = (body as any).monthlyEloMinTarget;
  if ((body as any).monthlyEloMaxTarget !== undefined) updates.monthlyEloMaxTarget = (body as any).monthlyEloMaxTarget;
  const [updated] = await db.update(settingsTable).set(updates).where(eq(settingsTable.id, settings.id)).returning();
  res.json(updated);
});

export { getOrCreateSettings };
export default router;
