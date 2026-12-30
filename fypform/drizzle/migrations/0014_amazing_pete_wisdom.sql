CREATE TABLE "attendance_plans" (
	"id" serial PRIMARY KEY NOT NULL,
	"clerk_user_id" varchar(128) NOT NULL,
	"semester" varchar(20) NOT NULL,
	"intake_year" varchar(24) NOT NULL,
	"data" json NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
