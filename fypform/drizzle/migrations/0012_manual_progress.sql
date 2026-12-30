CREATE TABLE "progress_snapshots" (
 "id" serial PRIMARY KEY,
 "clerk_user_id" varchar(128) NOT NULL,
 "semester" varchar(20) NOT NULL,
 "intake_year" varchar(24) NOT NULL,
 "data" json NOT NULL,
 "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "progress_owner_created_idx" ON "progress_snapshots" ("clerk_user_id", "created_at");
--> statement-breakpoint
CREATE TABLE "support_requests" (
 "id" serial PRIMARY KEY,
 "clerk_user_id" varchar(128) NOT NULL,
 "message" varchar(2000) NOT NULL,
 "status" varchar(20) DEFAULT 'new' NOT NULL,
 "response" varchar(2000) DEFAULT '' NOT NULL,
 "created_at" timestamp DEFAULT now() NOT NULL,
 "updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "support_owner_created_idx" ON "support_requests" ("clerk_user_id", "created_at");
