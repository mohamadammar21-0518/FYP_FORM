CREATE TABLE "clerk_student_records" (
	"clerk_user_id" varchar(128) NOT NULL,
	"period" varchar(40) NOT NULL,
	"data" json NOT NULL,
	CONSTRAINT "clerk_student_records_clerk_user_id_period_pk" PRIMARY KEY("clerk_user_id","period")
);
--> statement-breakpoint
ALTER TABLE "attendance_submissions" ADD COLUMN "school" varchar(150);--> statement-breakpoint
ALTER TABLE "attendance_submissions" ADD COLUMN "programme" varchar(150);