import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value: string | undefined) => value?.trim() || undefined;
const list = (value: string | undefined) => (value ?? '').split(/[\s,]+/).filter(Boolean);

export const variables = defineEnvVars({
	DATABASE_URL: { description: 'Postgres connection string.' },
	HACK_CLUB_AUTH_CLIENT_ID: {
		description: 'Hack Club Auth app client ID. Without it (and the secret), logging in is off.',
		schema: optional
	},
	HACK_CLUB_AUTH_CLIENT_SECRET: { description: 'Hack Club Auth app client secret.', schema: optional },
	HACK_CLUB_AUTH_ISSUER: {
		description: 'Hack Club Auth issuer URL (a local mock in development and tests).',
		schema: (value) => optional(value) ?? 'https://auth.hackclub.com'
	},
	ADMIN_SLACK_IDS: {
		description: 'Slack user IDs allowed into /admin, comma or space separated.',
		schema: (value) => new Set(list(value).map((id) => id.toUpperCase()))
	},
	ADMIN_KEY: {
		description:
			'Lets scripts act as an admin with an authorization: Bearer header. Their Slack ID, a colon, then at least 32 random characters (openssl rand -hex 32).',
		schema: (value) => {
			const key = optional(value);
			if (key && !/^U[A-Z0-9]+:\S{32,}$/.test(key)) throw new Error('ADMIN_KEY must look like U123:<32+ characters>');
			return key;
		}
	},
	R2_ACCOUNT_ID: {
		description: 'Cloudflare account ID for the R2 bucket that holds thumbnails. Without R2, uploads go to .uploads/.',
		schema: optional
	},
	R2_ACCESS_KEY_ID: { description: 'R2 API token access key ID.', schema: optional },
	R2_SECRET_ACCESS_KEY: { description: 'R2 API token secret access key.', schema: optional },
	R2_BUCKET: { description: 'R2 bucket name.', schema: optional },
	R2_PUBLIC_URL: {
		description: "The bucket's public base URL (its r2.dev or custom domain), with no trailing slash.",
		schema: (value) => optional(value)?.replace(/\/+$/, '')
	},
	SLACK_BOT_TOKEN: {
		description: "The Slack app's bot token (xoxb-). Without it, projects get no comments thread.",
		schema: optional
	},
	SLACK_SIGNING_SECRET: { description: "The Slack app's signing secret, for its events.", schema: optional },
	SLACK_CLIENT_ID: { description: "The Slack app's client ID, for connecting Slack accounts.", schema: optional },
	SLACK_CLIENT_SECRET: {
		description: "The Slack app's client secret. Also encrypts the saved Slack tokens.",
		schema: optional
	},
	SLACK_CHANNEL: {
		description: 'ID of the channel everyone is added to when they finish /welcome (C...).',
		schema: optional
	},
	SLACK_COMMENTS_CHANNEL: {
		description: 'ID of the channel that holds a thread per shipped project (C...).',
		schema: optional
	},
	SLACK_SESSION_TOKEN: {
		description:
			"A throwaway Slack account's browser session token (xoxc-), for chat.slugifyUrl, which takes nothing else.",
		schema: optional
	},
	SLACK_SESSION_COOKIE: { description: "That session's d cookie (xoxd-).", schema: optional },
	ARGUS_API_KEY: {
		description: 'An Argus key with accounts:created, for when Slack accounts were made.',
		schema: optional
	},
	ARGUS_API_URL: {
		description: 'Where Argus is (the mock Slack in tests).',
		schema: (value) => (optional(value) ?? 'https://argus.jer.app').replace(/\/+$/, '')
	},
	SLACK_API_URL: {
		description: 'Where Slack is (a local mock in development and tests).',
		schema: (value) => (optional(value) ?? 'https://slack.com').replace(/\/+$/, '')
	},
	AIRTABLE_TOKEN: {
		description:
			'Airtable personal access token with data.records:read and data.records:write on the base. Without it (and the base), nothing syncs to Airtable.',
		schema: optional
	},
	AIRTABLE_BASE_ID: {
		description:
			'The Airtable base (app...) whose People, Teachers and YSWS Project Submission tables the sync keeps current.',
		schema: optional
	},
	PLATFORM: {
		description: "Set to 'open' at launch (until then only admins see Explore, projects, profiles and prizes).",
		schema: (value) => value?.trim() === 'open'
	},
	SHIPPING_OPENS: {
		description:
			'When everyone can ship, as an ISO time like 2026-12-21T05:00:00Z (before it, or unset, only pioneers and admins can).',
		schema: (value) => {
			const time = optional(value);
			if (!time) return undefined;
			if (Number.isNaN(Date.parse(time))) throw new Error(`SHIPPING_OPENS isn't a time: ${time}`);
			return new Date(time);
		}
	},
	RATE_LIMITS: {
		description: "Set to 'off' to turn off the per-address limits on signups and searches (tests do).",
		schema: (value) => value?.trim() !== 'off'
	},
	EMBED_CHECK: {
		description: "Set to 'off' to skip asking play links whether they allow framing (tests do).",
		schema: (value) => value?.trim() !== 'off'
	},
	EXTRA_HOSTS: {
		description:
			'Hostnames to answer for besides *.hackclub.com and *.k.hackclub.dev, comma or space separated (like a preview).',
		schema: list
	},
	IP_ENCRYPTION_KEY: {
		description:
			'Encrypts the addresses kept with project views, and keys the hash that counts each one once. At least 32 random characters (openssl rand -base64 32). Changing it makes saved addresses unreadable and recounts views from scratch.',
		schema: (value) => {
			const key = value?.trim() ?? '';
			if (key.length < 32)
				throw new Error('IP_ENCRYPTION_KEY must be at least 32 characters (openssl rand -base64 32)');
			return key;
		}
	},
	SITE_ORIGIN: {
		description:
			"The site's public address for links and pictures in Slack, when Slack can't reach the request's (like a local server behind a preview tunnel).",
		schema: (value) => optional(value)?.replace(/\/+$/, '')
	}
});
