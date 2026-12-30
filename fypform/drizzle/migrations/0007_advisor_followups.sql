ALTER TABLE "advisor_meetings" ADD COLUMN "due_date" varchar(10);--> statement-breakpoint
ALTER TABLE "advisor_meetings" ADD COLUMN "shared" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "advisor_meetings" ADD COLUMN "completed_at" timestamp;