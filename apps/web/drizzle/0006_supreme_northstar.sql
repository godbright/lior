CREATE TABLE "pages" (
	"repo_id" bigint NOT NULL,
	"path" text NOT NULL,
	"blob_sha" text,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"haystack" text GENERATED ALWAYS AS (lower(path || E'\n' || title || E'\n' || body)) STORED,
	CONSTRAINT "pages_repo_id_path_pk" PRIMARY KEY("repo_id","path")
);
--> statement-breakpoint
ALTER TABLE "pages" ADD CONSTRAINT "pages_repo_id_repos_id_fk" FOREIGN KEY ("repo_id") REFERENCES "public"."repos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pages_haystack" ON "pages" USING gin ("haystack" gin_trgm_ops);--> statement-breakpoint
UPDATE "repos" SET "pushed_at" = NULL, "last_sha" = NULL;
