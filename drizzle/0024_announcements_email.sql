-- the Hack Club announcements email links to ?ref=announcements_email
CREATE OR REPLACE FUNCTION "source_group"(detail text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
	SELECT CASE
		WHEN detail IS NULL THEN 'Unknown'
		WHEN detail = 'hack-club-explore' OR regexp_replace(lower(detail), '[^a-z]', '', 'g') ~ '(codeai|hourofai|codeorg)' THEN 'CodeAI'
		WHEN detail IN ('slack_announcement', 'announcements_email', 'programs', 'slack', 'slack community', 'email', 'hackclub.com', 'auth.hackclub.com', 'ysws.hackclub.com')
			OR detail LIKE '%.hackclub.com' THEN 'Hack Club'
		WHEN detail IN ('chatgpt.com', 'gemini.google.com', 'perplexity.ai', 'claude.ai', 'copilot.microsoft.com') THEN 'AI search'
		WHEN detail IN ('google', 'bing', 'duckduckgo', 'yahoo', 'ecosia') THEN 'Search'
		WHEN detail IN ('instagram', 'youtube', 'x', 'reddit', 'discord', 'tiktok', 'facebook', 'linkedin') THEN 'Social'
		ELSE 'Other'
	END
$$;
