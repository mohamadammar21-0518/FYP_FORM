ALTER TABLE "student_achievements" ADD COLUMN "evidence" json;--> statement-breakpoint
ALTER TABLE "student_achievements" ADD COLUMN "shared" boolean DEFAULT false NOT NULL;