CREATE TABLE "assistant_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"account_id" varchar(160) NOT NULL,
	"role" varchar(16) NOT NULL,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "assistant_account_role_created_idx" ON "assistant_messages" USING btree ("account_id","role","created_at");--> statement-breakpoint
CREATE INDEX "attendance_student_created_idx" ON "attendance_submissions" USING btree ("verified_student_id","created_at");--> statement-breakpoint
CREATE INDEX "records_roster_period_idx" ON "clerk_student_records" USING btree ("verified_student_id","period");--> statement-breakpoint
CREATE INDEX "meetings_student_advisor_date_idx" ON "advisor_meetings" USING btree ("student_id","advisor_id","date");--> statement-breakpoint
CREATE INDEX "roster_advisor_idx" ON "student_roster" USING btree ("advisor_id");--> statement-breakpoint
CREATE INDEX "achievements_owner_date_idx" ON "student_achievements" USING btree ("clerk_user_id","date");