ALTER TABLE "users" ADD COLUMN "first_referrer" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "first_landing" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "first_visit_at" timestamp with time zone;--> statement-breakpoint
-- a referring url as a short source name, e.g. https://app.slack.com/ -> slack
CREATE OR REPLACE FUNCTION "referrer_source"(referrer text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
	SELECT CASE
		WHEN host IS NULL OR host = '' THEN NULL
		WHEN host = 'slack.com' OR host LIKE '%.slack.com' THEN 'slack'
		WHEN host IN ('chatgpt.com', 'chat.openai.com') THEN 'chatgpt.com'
		WHEN host = 'gemini.google.com' THEN 'gemini.google.com'
		WHEN host ~ '(^|\.)google\.[a-z.]+$' THEN 'google'
		WHEN host = 'bing.com' OR host LIKE '%.bing.com' THEN 'bing'
		WHEN host = 'duckduckgo.com' THEN 'duckduckgo'
		WHEN host LIKE '%instagram.com' THEN 'instagram'
		WHEN host IN ('youtube.com', 'm.youtube.com', 'youtu.be') THEN 'youtube'
		WHEN host IN ('t.co', 'x.com', 'twitter.com') THEN 'x'
		WHEN host LIKE '%reddit.com' THEN 'reddit'
		WHEN host IN ('discord.com', 'discordapp.com') THEN 'discord'
		ELSE host
	END
	FROM (SELECT regexp_replace(lower(substring(referrer from '^[a-zA-Z]+://([^/:?#]+)')), '^www\.', '') AS host) h
$$;--> statement-breakpoint
-- the most specific thing that says why a person came: an explicit ref, then the utm source, then the site that sent them
CREATE OR REPLACE FUNCTION "source_detail"(u "users") RETURNS text LANGUAGE sql STABLE AS $$
	SELECT coalesce(
		"credited_ref"(u),
		lower(nullif(CASE WHEN u."rsvp_at" IS NOT NULL AND (u."first_login_at" IS NULL OR u."rsvp_at" <= u."first_login_at")
			THEN u."rsvp_utm_source" ELSE u."utm_source" END, '')),
		"referrer_source"(u."first_referrer")
	)
$$;--> statement-breakpoint
-- who to thank for it, broadly; a new campaign name lands in Other until it's added here
CREATE OR REPLACE FUNCTION "source_group"(detail text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
	SELECT CASE
		WHEN detail IS NULL THEN 'Unknown'
		WHEN detail IN ('hourofai', 'codeai', 'hourofai.org', 'code.org', 'studio.code.org') THEN 'CodeAI'
		WHEN detail IN ('slack_announcement', 'programs', 'hack-club-explore', 'slack', 'email', 'hackclub.com', 'auth.hackclub.com', 'ysws.hackclub.com')
			OR detail LIKE '%.hackclub.com' THEN 'Hack Club'
		WHEN detail IN ('chatgpt.com', 'gemini.google.com', 'perplexity.ai', 'claude.ai', 'copilot.microsoft.com') THEN 'AI search'
		WHEN detail IN ('google', 'bing', 'duckduckgo', 'yahoo', 'ecosia') THEN 'Search'
		WHEN detail IN ('instagram', 'youtube', 'x', 'reddit', 'discord', 'tiktok', 'facebook', 'linkedin') THEN 'Social'
		ELSE 'Other'
	END
$$;--> statement-breakpoint
CREATE OR REPLACE VIEW "stats"."people" AS
	SELECT least(u."rsvp_at", CASE WHEN u."welcomed_at" IS NOT NULL THEN coalesce(u."first_login_at", u."created_at") END) AS "created_at",
		"credited_ref"(u) AS "ref",
		lower(u."rsvp_ref") AS "rsvp_ref",
		lower(u."ref") AS "account_ref",
		u."welcomed_at" IS NOT NULL AS "has_account",
		u."hour_of_ai_url" IS NOT NULL OR EXISTS (
			SELECT 1 FROM "public"."project_authors" pa JOIN "public"."projects" p ON p."id" = pa."project_id"
			WHERE pa."user_id" = u."id" AND p."approved_at" IS NOT NULL
		) AS "has_project",
		"source_group"("source_detail"(u)) AS "source_group",
		"source_detail"(u) AS "source_detail"
	FROM "public"."users" u
	WHERE NOT u."is_test" AND (u."rsvp_at" IS NOT NULL OR u."welcomed_at" IS NOT NULL);
