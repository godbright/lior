CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
-- array_to_string is not marked immutable, which a generated column requires.
CREATE FUNCTION lior_join(text[]) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT coalesce(array_to_string($1, E'\n'), '') $$;
