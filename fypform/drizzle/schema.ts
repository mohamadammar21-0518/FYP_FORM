import {
  json,
  pgEnum,
  pgTable,
  serial,
  timestamp,
  varchar,
  numeric,
} from "drizzle-orm/pg-core";
import type { CourseAttendanceEntry, Semester } from "../shared/courses";

export const intakeYearEnum = pgEnum("intake_year", [
  "2026/2027 October",
  "2026/27 March",
]);

export const advisors = pgTable("advisors", {
  id: varchar("id", { length: 80 }).primaryKey(),
  name: varchar("name", { length: 150 }).notNull(),
  keyHash: varchar("key_hash", { length: 64 }).notNull().unique(),
});
export const roster = pgTable("student_roster", {
  id: varchar("id", { length: 11 }).primaryKey(),
  name: varchar("name", { length: 150 }).notNull(),
  advisorId: varchar("advisor_id", { length: 80 })
    .notNull()
    .references(() => advisors.id),
  keyHash: varchar("key_hash", { length: 64 }).notNull().unique(),
});
export const meetings = pgTable("advisor_meetings", {
  id: serial("id").primaryKey(),
  studentId: varchar("student_id", { length: 11 })
    .notNull()
    .references(() => roster.id),
  advisorId: varchar("advisor_id", { length: 80 })
    .notNull()
    .references(() => advisors.id),
  date: varchar("date", { length: 10 }).notNull(),
  notes: varchar("notes", { length: 4000 }).notNull(),
  followUp: varchar("follow_up", { length: 2000 }).notNull(),
});
export const attendanceSubmissions = pgTable("attendance_submissions", {
  id: serial("id").primaryKey(),
  fullName: varchar("full_name", { length: 150 }).notNull(),
  studentId: varchar("student_id", { length: 80 }).notNull(),
  verifiedStudentId: varchar("verified_student_id", { length: 11 }).references(
    () => roster.id
  ),
  previousGrades:
    json("previous_grades").$type<import("../shared/courses").PastGrade[]>(),
  studentAdvisor: varchar("student_advisor", { length: 150 }),
  intakeYear: intakeYearEnum("intake_year").notNull(),
  semester: varchar("semester", { length: 20 }),
  school: varchar("school", { length: 150 }),
  programme: varchar("programme", { length: 150 }),
  // JSON array: [{ courseCode, courseName, attendancePercentage }]
  courseAttendance: json("course_attendance")
    .$type<CourseAttendanceEntry[]>()
    .notNull(),
  // GPA/CGPA may be unavailable in Semester 1.
  gpa: numeric("gpa", { precision: 3, scale: 2 }),
  cgpa: numeric("cgpa", { precision: 3, scale: 2 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type AttendanceSubmission = typeof attendanceSubmissions.$inferSelect;
export type InsertAttendanceSubmission =
  typeof attendanceSubmissions.$inferInsert;
