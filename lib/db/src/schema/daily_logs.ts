import { pgTable, serial, date, real, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const dailyLogsTable = pgTable("daily_logs", {
  id: serial("id").primaryKey(),
  date: date("date").notNull().unique(),
  sleepHours: real("sleep_hours").notNull().default(0),
  focusedHours: real("focused_hours").notNull().default(0),
  lecturesTaken: integer("lectures_taken").notNull().default(0),
  questionsDone: integer("questions_done").notNull().default(0),
  meditationDone: boolean("meditation_done").notNull().default(false),
  exerciseDone: boolean("exercise_done").notNull().default(false),
  eloDelta: integer("elo_delta").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDailyLogSchema = createInsertSchema(dailyLogsTable).omit({ id: true, createdAt: true });
export type InsertDailyLog = z.infer<typeof insertDailyLogSchema>;
export type DailyLog = typeof dailyLogsTable.$inferSelect;
