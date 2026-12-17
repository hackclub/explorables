-- auth.hackclub.com is the oauth redirect back to us, never a referral
CREATE OR REPLACE FUNCTION "referrer_source"("referrer" text) RETURNS text
LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE AS $$
DECLARE
	host text := regexp_replace(lower(substring(referrer from '^[a-zA-Z]+://([^/:?#]+)')), '^www\.', '');
BEGIN
	RETURN CASE
		WHEN host IS NULL OR host = '' OR host = 'auth.hackclub.com' THEN NULL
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
