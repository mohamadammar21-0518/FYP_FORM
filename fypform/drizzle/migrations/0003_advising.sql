CREATE TABLE "advisors" (
	"id" varchar(80) PRIMARY KEY NOT NULL,
	"name" varchar(150) NOT NULL,
	"key_hash" varchar(64) NOT NULL,
	CONSTRAINT "advisors_key_hash_unique" UNIQUE("key_hash")
);
--> statement-breakpoint
CREATE TABLE "advisor_meetings" (
	"id" serial PRIMARY KEY NOT NULL,
	"student_id" varchar(11) NOT NULL,
	"advisor_id" varchar(80) NOT NULL,
	"date" varchar(10) NOT NULL,
	"notes" varchar(4000) NOT NULL,
	"follow_up" varchar(2000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_roster" (
	"id" varchar(11) PRIMARY KEY NOT NULL,
	"name" varchar(150) NOT NULL,
	"advisor_id" varchar(80) NOT NULL,
	"key_hash" varchar(64) NOT NULL,
	CONSTRAINT "student_roster_key_hash_unique" UNIQUE("key_hash")
);
--> statement-breakpoint
ALTER TABLE "attendance_submissions" ADD COLUMN "verified_student_id" varchar(11);--> statement-breakpoint
ALTER TABLE "attendance_submissions" ADD COLUMN "previous_grades" json;--> statement-breakpoint
ALTER TABLE "advisor_meetings" ADD CONSTRAINT "advisor_meetings_student_id_student_roster_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."student_roster"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advisor_meetings" ADD CONSTRAINT "advisor_meetings_advisor_id_advisors_id_fk" FOREIGN KEY ("advisor_id") REFERENCES "public"."advisors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_roster" ADD CONSTRAINT "student_roster_advisor_id_advisors_id_fk" FOREIGN KEY ("advisor_id") REFERENCES "public"."advisors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_submissions" ADD CONSTRAINT "attendance_submissions_verified_student_id_student_roster_id_fk" FOREIGN KEY ("verified_student_id") REFERENCES "public"."student_roster"("id") ON DELETE no action ON UPDATE no action;