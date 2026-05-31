import { pgTable, serial, date, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const eloHistoryTable = pgTable("elo_history", {
  id: serial("id").primaryKey(),
  date: date("date").notNull(),
  eloValue: integer("elo_value").notNull(),
  delta: integer("delta").notNull(),
  reason: text("reason").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertEloHistorySchema = createInsertSchema(eloHistoryTable).omit({ id: true, createdAt: true });
export type InsertEloHistory = z.infer<typeof insertEloHistorySchema>;
export type EloHistory = typeof eloHistoryTable.$inferSelect;
