import { pgTable, serial, integer, text, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const lecturesTable = pgTable("lectures", {
  id: serial("id").primaryKey(),
  chapterId: integer("chapter_id").notNull(),
  subjectId: integer("subject_id").notNull(),
  lectureNumber: integer("lecture_number").notNull(),
  title: text("title").notNull(),
  durationMinutes: integer("duration_minutes").notNull().default(0),
  dppAvailable: boolean("dpp_available").notNull().default(true),
  isExtraLecture: boolean("is_extra_lecture").notNull().default(false),
  isRescheduled: boolean("is_rescheduled").notNull().default(false),
  isHomeworkDiscussion: boolean("is_homework_discussion").notNull().default(false),
  isRecorded: boolean("is_recorded").notNull().default(false),
  lectureCompleted: boolean("lecture_completed").notNull().default(false),
  homeworkCompleted: boolean("homework_completed").notNull().default(false),
  notesCompleted: boolean("notes_completed").notNull().default(false),
  pyqPracticed: boolean("pyq_practiced").notNull().default(false),
  modulePracticed: boolean("module_practiced").notNull().default(false),
  questionsDone: integer("questions_done").notNull().default(0),
  completionDate: timestamp("completion_date", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertLectureSchema = createInsertSchema(lecturesTable).omit({ id: true, createdAt: true });
export type InsertLecture = z.infer<typeof insertLectureSchema>;
export type Lecture = typeof lecturesTable.$inferSelect;
