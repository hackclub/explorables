-- a ref we know beats an AI tool's utm, which can come from a later link (ChatGPT adds one to every link it shows); an AI referrer is from the first visit, so it still wins
CREATE OR REPLACE FUNCTION "source_group"(detail text) RETURNS text LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE AS $$
BEGIN
	RETURN CASE
		WHEN detail IS NULL THEN 'Unknown'
		WHEN detail = 'hack-club-explore' OR regexp_replace(lower(detail), '[^a-z]', '', 'g') ~ '(codeai|hourofai|codeorg)' THEN 'CodeAI'
		WHEN detail IN ('slack_announcement', 'announcements_email', 'programs', 'slack', 'slack community', 'email', 'hackclub.com', 'auth.hackclub.com', 'ysws.hackclub.com')
			OR detail LIKE '%.hackclub.com' THEN 'Hack Club'
		WHEN detail IN ('chatgpt.com', 'gemini.google.com', 'perplexity.ai', 'claude.ai', 'copilot.microsoft.com') THEN 'AI search'
		WHEN detail IN ('google', 'bing', 'duckduckgo', 'yahoo', 'ecosia', 'brave') THEN 'Search'
		WHEN detail IN ('instagram', 'youtube', 'x', 'reddit', 'discord', 'tiktok', 'facebook', 'linkedin') THEN 'Social'
		ELSE 'Other'
	END;
END
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "auto_source_detail"(u "users") RETURNS text LANGUAGE plpgsql STABLE PARALLEL SAFE AS $$
DECLARE
	ref text := "credited_ref"(u);
	site text := "referrer_source"(u."first_referrer");
	utm text := lower(nullif(CASE WHEN u."rsvp_at" IS NOT NULL AND (u."first_login_at" IS NULL OR u."rsvp_at" <= u."first_login_at")
		THEN u."rsvp_utm_source" ELSE u."utm_source" END, ''));
BEGIN
	RETURN coalesce(
		CASE WHEN "source_group"(site) = 'AI search' THEN site END,
		CASE WHEN "source_group"(ref) NOT IN ('Other', 'Unknown') THEN ref END,
		utm,
		site,
		CASE WHEN NOT "new_to_hack_club"(u) THEN 'slack community' END
	);
END
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION "referrer_source"("referrer" text) RETURNS text
LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE AS $$
DECLARE
	host text := regexp_replace(lower(substring(referrer from '^[a-zA-Z]+://([^/:?#]+)')), '^www\.', '');
BEGIN
	RETURN CASE
		WHEN host IS NULL OR host = '' THEN NULL
		WHEN host = 'slack.com' OR host LIKE '%.slack.com' THEN 'slack'
		WHEN host IN ('chatgpt.com', 'chat.openai.com') THEN 'chatgpt.com'
		WHEN host = 'gemini.google.com' THEN 'gemini.google.com'
		WHEN host ~ '(^|\.)google\.[a-z.]+$' THEN 'google'
		WHEN host = 'bing.com' OR host LIKE '%.bing.com' THEN 'bing'
		WHEN host = 'duckduckgo.com' THEN 'duckduckgo'
		WHEN host = 'search.brave.com' THEN 'brave'
		WHEN host LIKE '%instagram.com' THEN 'instagram'
		WHEN host IN ('youtube.com', 'm.youtube.com', 'youtu.be') THEN 'youtube'
		WHEN host IN ('t.co', 'x.com', 'twitter.com') THEN 'x'
		WHEN host LIKE '%reddit.com' THEN 'reddit'
		WHEN host IN ('discord.com', 'discordapp.com') THEN 'discord'
		ELSE host
	END;
END
$$;
