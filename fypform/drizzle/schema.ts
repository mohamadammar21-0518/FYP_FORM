import {
  json,
  pgTable,
  serial,
  timestamp,
  varchar,
  numeric,
  primaryKey,
  integer,
  boolean,
  index,
  text,
} from "drizzle-orm/pg-core";
import type { CourseAttendanceEntry, Semester } from "../shared/courses";

export const advisors = pgTable("advisors", {
  id: varchar("id", { length: 80 }).primaryKey(),
  name: varchar("name", { length: 150 }).notNull(),
  displayName: varchar("display_name", { length: 80 }),
  keyHash: varchar("key_hash", { length: 64 }).notNull().unique(),
});
export const roster = pgTable("student_roster", {
  id: varchar("id", { length: 11 }).primaryKey(),
  name: varchar("name", { length: 150 }).notNull(),
  advisorId: varchar("advisor_id", { length: 80 })
    .notNull()
    .references(() => advisors.id),
  keyHash: varchar("key_hash", { length: 64 }).notNull().unique(),
}, table => [index("roster_advisor_idx").on(table.advisorId)]);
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
  dueDate: varchar("due_date", { length: 10 }),
  shared: boolean("shared").notNull().default(false),
  completedAt: timestamp("completed_at"),
}, table => [index("meetings_student_advisor_date_idx").on(table.studentId, table.advisorId, table.date)]);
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
  intakeYear: varchar("intake_year", { length: 24 }).notNull(),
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
}, table => [index("attendance_student_created_idx").on(table.verifiedStudentId, table.createdAt)]);

export type AttendanceSubmission = typeof attendanceSubmissions.$inferSelect;
export const studentAchievements = pgTable("student_achievements", {
  id: serial("id").primaryKey(),
  clerkUserId: varchar("clerk_user_id", { length: 128 }).notNull(),
  category: varchar("category", { length: 80 }).notNull(),
  title: varchar("title", { length: 120 }).notNull(),
  date: varchar("date", { length: 10 }).notNull(),
  issuer: varchar("issuer", { length: 120 }).notNull(),
  contribution: varchar("contribution", { length: 1000 }).notNull(),
  evidence: json("evidence").$type<import("../shared/achievements").AchievementEvidence>(),
  shared: boolean("shared").notNull().default(false),
}, table => [index("achievements_owner_date_idx").on(table.clerkUserId, table.date)]);
export type InsertAttendanceSubmission =
  typeof attendanceSubmissions.$inferInsert;

export const setupDrafts = pgTable("student_setup_drafts", {
  owner: varchar("owner",{length:128}).primaryKey(),
  data: json("data").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const clerkStudentRecords = pgTable(
  "clerk_student_records",
  {
    clerkUserId: varchar("clerk_user_id", { length: 128 }).notNull(),
    verifiedStudentId: varchar("verified_student_id", { length: 11 }).references(() => roster.id, { onDelete: "set null" }),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    period: varchar("period", { length: 40 }).notNull(),
    data: json("data")
      .$type<
        | import("../shared/studentPortal").CurrentSemester
        | import("../shared/studentPortal").PreviousResult
      >()
      .notNull(),
  },
  table => [primaryKey({ columns: [table.clerkUserId, table.period] }), index("records_roster_period_idx").on(table.verifiedStudentId, table.period)]
);

export const assistantMessages = pgTable("assistant_messages", {
  id: serial("id").primaryKey(),
  accountId: varchar("account_id", { length: 160 }).notNull(),
  role: varchar("role", { length: 16 }).notNull(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, table => [index("assistant_account_role_created_idx").on(table.accountId, table.role, table.createdAt)]);

export const progressSnapshots = pgTable("progress_snapshots", {
  id: serial("id").primaryKey(),
  clerkUserId: varchar("clerk_user_id", { length: 128 }).notNull(),
  semester: varchar("semester", { length: 20 }).notNull(),
  intakeYear: varchar("intake_year", { length: 24 }).notNull(),
  data: json("data").$type<import("../shared/progress").ProgressInput>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, table => [index("progress_owner_created_idx").on(table.clerkUserId, table.createdAt)]);
export const supportRequests = pgTable("support_requests", {
  id: serial("id").primaryKey(),
  clerkUserId: varchar("clerk_user_id", { length: 128 }).notNull(),
  message: varchar("message", { length: 2000 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("new"),
  response: varchar("response", { length: 2000 }).notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, table => [index("support_owner_created_idx").on(table.clerkUserId, table.createdAt)]);

export const attendanceSimulations = pgTable("attendance_simulations", {
  clerkUserId: varchar("clerk_user_id", {length:128}).primaryKey(),
  week: integer("week").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const attendancePlans = pgTable("attendance_plans", {
 id: serial("id").primaryKey(),
 clerkUserId: varchar("clerk_user_id",{length:128}).notNull(),
 semester: varchar("semester",{length:20}).notNull(),
 intakeYear: varchar("intake_year",{length:24}).notNull(),
 data: json("data").$type<import("../shared/attendancePlan").AttendancePlan>().notNull(),
 createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const consultations = pgTable("consultations", {
  id: serial("id").primaryKey(),
  advisor: varchar("advisor", {length:80}).notNull().references(()=>advisors.id),
  student: varchar("student",{length:11}).references(()=>roster.id),
  starts: timestamp("starts",{withTimezone:true}).notNull(),
  status: text("status").notNull().default("available"),
  topic: text("topic").notNull().default(""),
  details: text("details").notNull().default(""),
  version: integer("version").notNull().default(1),
}, table=>[index("consultation_calendar").on(table.advisor,table.starts)]);

export const portalEvents = pgTable("portal_events",{
  id: serial("id").primaryKey(),
  eventKey:text("event_key").unique().notNull(),
  advisor:varchar("advisor",{length:80}).notNull().references(()=>advisors.id),
  student:varchar("student",{length:11}).notNull().references(()=>roster.id),
  kind:text("kind").notNull(),
  sender:text("sender").notNull(),
  body:text("body").notNull(),
  studentRead:boolean("student_read").notNull().default(false),
  advisorRead:boolean("advisor_read").notNull().default(false),
  created:timestamp("created",{withTimezone:true}).defaultNow().notNull(),
},table=>[index("events_participants").on(table.advisor,table.student,table.id)]);
