import { pgTable, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const revisionsTable = pgTable("revisions", {
  id: serial("id").primaryKey(),
  lectureId: integer("lecture_id").notNull(),
  revisionNumber: integer("revision_number").notNull(), // 1-6
  dueDate: timestamp("due_date", { withTimezone: true }).notNull(),
  completed: boolean("completed").notNull().default(false),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertRevisionSchema = createInsertSchema(revisionsTable).omit({ id: true, createdAt: true });
export type InsertRevision = z.infer<typeof insertRevisionSchema>;
export type Revision = typeof revisionsTable.$inferSelect;
