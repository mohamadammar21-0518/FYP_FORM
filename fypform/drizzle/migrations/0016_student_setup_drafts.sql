CREATE TABLE "student_setup_drafts" (
	"owner" varchar(128) PRIMARY KEY NOT NULL,
	"data" json NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
