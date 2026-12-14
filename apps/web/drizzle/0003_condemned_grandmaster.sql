CREATE TABLE "reviews" (
	"repo_id" bigint NOT NULL,
	"file" text NOT NULL,
	"seen" text NOT NULL,
	"reviewer" text NOT NULL,
	"reviewed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reviews_repo_id_file_pk" PRIMARY KEY("repo_id","file")
);
--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "verified" text;