-- anything CodeAI tags with their name counts for them, even a tag we haven't seen
CREATE OR REPLACE FUNCTION "source_group"(detail text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
	SELECT CASE
		WHEN detail IS NULL THEN 'Unknown'
		WHEN detail = 'hack-club-explore' OR regexp_replace(lower(detail), '[^a-z]', '', 'g') ~ '(codeai|hourofai|codeorg)' THEN 'CodeAI'
		WHEN detail IN ('slack_announcement', 'programs', 'slack', 'slack community', 'email', 'hackclub.com', 'auth.hackclub.com', 'ysws.hackclub.com')
			OR detail LIKE '%.hackclub.com' THEN 'Hack Club'
		WHEN detail IN ('chatgpt.com', 'gemini.google.com', 'perplexity.ai', 'claude.ai', 'copilot.microsoft.com') THEN 'AI search'
		WHEN detail IN ('google', 'bing', 'duckduckgo', 'yahoo', 'ecosia') THEN 'Search'
		WHEN detail IN ('instagram', 'youtube', 'x', 'reddit', 'discord', 'tiktok', 'facebook', 'linkedin') THEN 'Social'
		ELSE 'Other'
	END
$$;--> statement-breakpoint
-- AI tools tag every link they cite, so their tag or referrer beats the ref in that link;
-- a ref we don't recognize (anyone can make up /anything) counts as no ref
CREATE OR REPLACE FUNCTION "auto_source_detail"(u "users") RETURNS text LANGUAGE sql STABLE AS $$
	SELECT coalesce(
		CASE WHEN "source_group"(utm) = 'AI search' THEN utm END,
		CASE WHEN "source_group"("referrer_source"(u."first_referrer")) = 'AI search' THEN "referrer_source"(u."first_referrer") END,
		CASE WHEN "source_group"("credited_ref"(u)) NOT IN ('Other', 'Unknown') THEN "credited_ref"(u) END,
		utm,
		"referrer_source"(u."first_referrer"),
		CASE WHEN NOT "new_to_hack_club"(u) THEN 'slack community' END
	)
	FROM (SELECT lower(nullif(CASE WHEN u."rsvp_at" IS NOT NULL AND (u."first_login_at" IS NULL OR u."rsvp_at" <= u."first_login_at")
		THEN u."rsvp_utm_source" ELSE u."utm_source" END, '')) AS utm) first
$$;--> statement-breakpoint
-- hand-set Unknowns that were only there to drop a ref like that
UPDATE "users" u SET "source_override" = NULL, "source_override_placement" = NULL
	WHERE "source_override" = '' AND "source_group"("credited_ref"(u)) = 'Other';
