import { pgTable, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const questionStatsTable = pgTable("question_stats", {
  id: serial("id").primaryKey(),
  chapterId: integer("chapter_id").notNull().unique(),
  subjectId: integer("subject_id").notNull(),
  dppSolved: integer("dpp_solved").notNull().default(0),
  moduleSolved: integer("module_solved").notNull().default(0),
  pyqSolved: integer("pyq_solved").notNull().default(0),
  mockSolved: integer("mock_solved").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertQuestionStatSchema = createInsertSchema(questionStatsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertQuestionStat = z.infer<typeof insertQuestionStatSchema>;
export type QuestionStat = typeof questionStatsTable.$inferSelect;
