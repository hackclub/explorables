ALTER TABLE "users" ADD COLUMN "slack_created_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "slack_created_precision" text;--> statement-breakpoint
-- the first we heard of them: their first visit if we saw it, else their first record
CREATE OR REPLACE FUNCTION "first_contact"(u "users") RETURNS timestamptz LANGUAGE sql STABLE AS $$
	SELECT coalesce(u."first_visit_at", least(u."rsvp_at", u."first_login_at", u."created_at"))
$$;--> statement-breakpoint
-- whether their Hack Club Slack account is newer than their first contact with us (a day's slack for signing up that day); null when unknown
CREATE OR REPLACE FUNCTION "new_to_hack_club"(u "users") RETURNS boolean LANGUAGE sql STABLE AS $$
	SELECT CASE
		WHEN u."slack_created_at" IS NULL THEN NULL
		WHEN u."slack_created_precision" = 'month' THEN u."slack_created_at" + interval '1 month' > "first_contact"(u)
		ELSE u."slack_created_at" > "first_contact"(u) - interval '1 day'
	END
$$;--> statement-breakpoint
-- with nothing else to go on, someone already in the Slack before they found us came from the community
CREATE OR REPLACE FUNCTION "source_detail"(u "users") RETURNS text LANGUAGE sql STABLE AS $$
	SELECT coalesce(
		"credited_ref"(u),
		lower(nullif(CASE WHEN u."rsvp_at" IS NOT NULL AND (u."first_login_at" IS NULL OR u."rsvp_at" <= u."first_login_at")
			THEN u."rsvp_utm_source" ELSE u."utm_source" END, '')),
		"referrer_source"(u."first_referrer"),
		CASE WHEN NOT "new_to_hack_club"(u) THEN 'slack community' END
	)
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "source_group"(detail text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
	SELECT CASE
		WHEN detail IS NULL THEN 'Unknown'
		WHEN detail IN ('hourofai', 'codeai', 'hourofai.org', 'code.org', 'studio.code.org') THEN 'CodeAI'
		WHEN detail IN ('slack_announcement', 'programs', 'hack-club-explore', 'slack', 'slack community', 'email', 'hackclub.com', 'auth.hackclub.com', 'ysws.hackclub.com')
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
		"source_detail"(u) AS "source_detail",
		"new_to_hack_club"(u) AS "new_to_hack_club"
	FROM "public"."users" u
	WHERE NOT u."is_test" AND (u."rsvp_at" IS NOT NULL OR u."welcomed_at" IS NOT NULL);
