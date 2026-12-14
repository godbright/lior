DELETE FROM "pages";
--> statement-breakpoint
UPDATE "repos" SET "pushed_at" = NULL, "last_sha" = NULL;
--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "date" timestamp NOT NULL;
