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
	EXTRA_HOSTS: {
		description:
			'Hostnames to answer for besides *.hackclub.com and *.k.hackclub.dev, comma separated (like a preview).',
		schema: list
	}
});
