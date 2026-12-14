CREATE TABLE "sessions" (
	"repo" text NOT NULL,
	"file" text NOT NULL,
	"title" text NOT NULL,
	"date" timestamp NOT NULL,
	"summary" text NOT NULL,
	"goal" text,
	"feature" text,
	"author" text,
	"type" text,
	"status" text,
	"tags" text[] NOT NULL,
	"files" text[] NOT NULL,
	"open_questions" integer NOT NULL,
	"branch" text,
	"commit" text,
	"pr" text,
	"session_id" text,
	"body" text NOT NULL,
	CONSTRAINT "sessions_repo_file_pk" PRIMARY KEY("repo","file")
);
--> statement-breakpoint
CREATE INDEX "sessions_date" ON "sessions" USING btree ("date");