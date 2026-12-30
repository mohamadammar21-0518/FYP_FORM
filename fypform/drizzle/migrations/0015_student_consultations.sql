CREATE TABLE "consultations" (
	"id" serial PRIMARY KEY NOT NULL,
	"advisor" varchar(80) NOT NULL,
	"student" varchar(11),
	"starts" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'available' NOT NULL,
	"topic" text DEFAULT '' NOT NULL,
	"details" text DEFAULT '' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portal_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_key" text NOT NULL,
	"advisor" varchar(80) NOT NULL,
	"student" varchar(11) NOT NULL,
	"kind" text NOT NULL,
	"sender" text NOT NULL,
	"body" text NOT NULL,
	"student_read" boolean DEFAULT false NOT NULL,
	"advisor_read" boolean DEFAULT false NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "portal_events_event_key_unique" UNIQUE("event_key")
);
--> statement-breakpoint
ALTER TABLE "consultations" ADD CONSTRAINT "consultations_advisor_advisors_id_fk" FOREIGN KEY ("advisor") REFERENCES "public"."advisors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consultations" ADD CONSTRAINT "consultations_student_student_roster_id_fk" FOREIGN KEY ("student") REFERENCES "public"."student_roster"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_events" ADD CONSTRAINT "portal_events_advisor_advisors_id_fk" FOREIGN KEY ("advisor") REFERENCES "public"."advisors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_events" ADD CONSTRAINT "portal_events_student_student_roster_id_fk" FOREIGN KEY ("student") REFERENCES "public"."student_roster"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "consultation_calendar" ON "consultations" USING btree ("advisor","starts");--> statement-breakpoint
CREATE INDEX "events_participants" ON "portal_events" USING btree ("advisor","student","id");