import { pgTable, serial, text, boolean, real, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const settingsTable = pgTable("settings", {
  id: serial("id").primaryKey(),
  theme: text("theme").notNull().default("dark"),
  sidebarCollapsed: boolean("sidebar_collapsed").notNull().default(false),
  targetDate: timestamp("target_date", { withTimezone: true }),
  dailyStudyGoalHours: real("daily_study_goal_hours").notNull().default(6),
  currentElo: integer("current_elo").notNull().default(1200),
  monthlyEloMinTarget: integer("monthly_elo_min_target").notNull().default(1100),
  monthlyEloMaxTarget: integer("monthly_elo_max_target").notNull().default(1500),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertSettingsSchema = createInsertSchema(settingsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertSettings = z.infer<typeof insertSettingsSchema>;
export type Settings = typeof settingsTable.$inferSelect;
