import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const completionLogTable = pgTable("completion_log", {
  id: serial("id").primaryKey(),
  entityType: text("entity_type").notNull(), // 'lecture' | 'homework' | 'notes' | 'pyq' | 'revision'
  entityId: integer("entity_id").notNull(),
  subjectId: integer("subject_id").notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCompletionLogSchema = createInsertSchema(completionLogTable).omit({ id: true });
export type InsertCompletionLog = z.infer<typeof insertCompletionLogSchema>;
export type CompletionLog = typeof completionLogTable.$inferSelect;
