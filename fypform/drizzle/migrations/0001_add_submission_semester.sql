ALTER TABLE "attendance_submissions" ADD COLUMN IF NOT EXISTS "semester" varchar(20);--> statement-breakpoint
ALTER TABLE "attendance_submissions"
  ALTER COLUMN "student_id" SET DATA TYPE varchar(80),
  ALTER COLUMN "semester" DROP NOT NULL,
  ALTER COLUMN "gpa" DROP NOT NULL,
  ALTER COLUMN "cgpa" DROP NOT NULL;
