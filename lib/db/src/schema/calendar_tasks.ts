import { pgTable, serial, integer, text, boolean, date, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const calendarTasksTable = pgTable("calendar_tasks", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  date: date("date").notNull(),
  subjectId: integer("subject_id"),
  completed: boolean("completed").notNull().default(false),
  color: text("color").notNull().default("#6366f1"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCalendarTaskSchema = createInsertSchema(calendarTasksTable).omit({ id: true, createdAt: true });
export type InsertCalendarTask = z.infer<typeof insertCalendarTaskSchema>;
export type CalendarTask = typeof calendarTasksTable.$inferSelect;
