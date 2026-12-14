CREATE TABLE "ai_keys" (
	"user_id" text NOT NULL,
	"provider" text NOT NULL,
	"sealed" text NOT NULL,
	"hint" text NOT NULL,
	CONSTRAINT "ai_keys_user_id_provider_pk" PRIMARY KEY("user_id","provider")
);
