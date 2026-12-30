CREATE TABLE "attendance_simulations" (
	"clerk_user_id" varchar(128) PRIMARY KEY NOT NULL,
	"week" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
