CREATE TABLE "student_achievements" (
	"id" serial PRIMARY KEY NOT NULL,
	"clerk_user_id" varchar(128) NOT NULL,
	"category" varchar(80) NOT NULL,
	"title" varchar(120) NOT NULL,
	"date" varchar(10) NOT NULL,
	"issuer" varchar(120) NOT NULL,
	"contribution" varchar(1000) NOT NULL
);
