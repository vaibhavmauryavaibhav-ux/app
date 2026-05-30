import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const formulasTable = pgTable("formulas", {
  id: serial("id").primaryKey(),
  subjectId: integer("subject_id").notNull(),
  chapterId: integer("chapter_id").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  tags: text("tags"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertFormulaSchema = createInsertSchema(formulasTable).omit({ id: true, createdAt: true });
export type InsertFormula = z.infer<typeof insertFormulaSchema>;
export type Formula = typeof formulasTable.$inferSelect;
