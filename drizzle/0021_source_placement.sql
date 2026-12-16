ALTER TABLE "users" ADD COLUMN "source_override_placement" text;--> statement-breakpoint
-- where on their source the link was: the button (utm_content), else the page (utm_medium), from whichever record came first
CREATE OR REPLACE FUNCTION "auto_source_placement"(u "users") RETURNS text LANGUAGE sql STABLE AS $$
	SELECT CASE WHEN u."rsvp_at" IS NOT NULL AND (u."first_login_at" IS NULL OR u."rsvp_at" <= u."first_login_at")
		THEN coalesce(nullif(u."rsvp_utm_content", ''), nullif(u."rsvp_utm_medium", ''))
		ELSE coalesce(nullif(u."utm_content", ''), nullif(u."utm_medium", ''))
	END
$$;--> statement-breakpoint
-- an admin's choice comes with its own placement, or none
CREATE OR REPLACE FUNCTION "source_placement"(u "users") RETURNS text LANGUAGE sql STABLE AS $$
	SELECT CASE WHEN u."source_override" IS NOT NULL THEN u."source_override_placement" ELSE "auto_source_placement"(u) END
$$;
