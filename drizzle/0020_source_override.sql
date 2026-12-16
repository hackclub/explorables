ALTER TABLE "users" ADD COLUMN "source_override" text;--> statement-breakpoint
-- the one ref set by hand meant "not that ref", so it carries over as Unknown
UPDATE "users" SET "source_override" = lower("ref_override") WHERE "ref_override" IS NOT NULL;--> statement-breakpoint
-- the ref they came with, as it came: whichever record first gave us their email
CREATE OR REPLACE FUNCTION "credited_ref"(u "users") RETURNS text LANGUAGE sql STABLE AS $$
	SELECT CASE
		WHEN u."rsvp_at" IS NOT NULL AND (u."first_login_at" IS NULL OR u."rsvp_at" <= u."first_login_at") THEN lower(u."rsvp_ref")
		ELSE lower(u."ref")
	END
$$;--> statement-breakpoint
-- what the rules alone say brought them: an explicit ref, then the utm source, then the site that sent them, then the Slack they were already in
CREATE OR REPLACE FUNCTION "auto_source_detail"(u "users") RETURNS text LANGUAGE sql STABLE AS $$
	SELECT coalesce(
		nullif("credited_ref"(u), ''),
		lower(nullif(CASE WHEN u."rsvp_at" IS NOT NULL AND (u."first_login_at" IS NULL OR u."rsvp_at" <= u."first_login_at")
			THEN u."rsvp_utm_source" ELSE u."utm_source" END, '')),
		"referrer_source"(u."first_referrer"),
		CASE WHEN NOT "new_to_hack_club"(u) THEN 'slack community' END
	)
$$;--> statement-breakpoint
-- an admin's choice wins over the rules
CREATE OR REPLACE FUNCTION "source_detail"(u "users") RETURNS text LANGUAGE sql STABLE AS $$
	SELECT CASE WHEN u."source_override" IS NOT NULL THEN nullif(u."source_override", '') ELSE "auto_source_detail"(u) END
$$;--> statement-breakpoint
-- hack.club/explore was only ever on CodeAI's site
CREATE OR REPLACE FUNCTION "source_group"(detail text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
	SELECT CASE
		WHEN detail IS NULL THEN 'Unknown'
		WHEN detail IN ('hourofai', 'codeai', 'hack-club-explore', 'hourofai.org', 'code.org', 'studio.code.org') THEN 'CodeAI'
		WHEN detail IN ('slack_announcement', 'programs', 'slack', 'slack community', 'email', 'hackclub.com', 'auth.hackclub.com', 'ysws.hackclub.com')
			OR detail LIKE '%.hackclub.com' THEN 'Hack Club'
		WHEN detail IN ('chatgpt.com', 'gemini.google.com', 'perplexity.ai', 'claude.ai', 'copilot.microsoft.com') THEN 'AI search'
		WHEN detail IN ('google', 'bing', 'duckduckgo', 'yahoo', 'ecosia') THEN 'Search'
		WHEN detail IN ('instagram', 'youtube', 'x', 'reddit', 'discord', 'tiktok', 'facebook', 'linkedin') THEN 'Social'
		ELSE 'Other'
	END
$$;
