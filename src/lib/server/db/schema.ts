import { sql } from 'drizzle-orm';
import { boolean, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

// Waitlist signups. One row per email; the public form never updates a
// row. Editing happens on /status after logging in with Hack Club Auth, which links the row to that account (hca_sub).
export const signups = pgTable(
	'signups',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		firstName: text('first_name').notNull(),
		email: text('email').notNull(), // stored trimmed and lowercased

		// Normalized: https://studio.code.org/projects/<lab>/<id>
		projectUrl: text('project_url').notNull(),
		projectLab: text('project_lab').notNull(),
		projectId: text('project_id').notNull(),

		ageConfirmed: boolean('age_confirmed').notNull(),

		// Optional sticker mailing address: all null, or line 1, city, state, postal code and country set.
		addressLine1: text('address_line1'),
		addressLine2: text('address_line2'),
		city: text('city'),
		state: text('state'),
		postalCode: text('postal_code'),
		country: text('country'),

		// Attribution (CodeAI links with ?ref=hourofai).
		ref: text('ref'),
		utmSource: text('utm_source'),
		utmMedium: text('utm_medium'),
		utmCampaign: text('utm_campaign'),
		utmTerm: text('utm_term'),
		utmContent: text('utm_content'),

		// Set on the first Hack Club Auth login whose verified email matches.
		hcaSub: text('hca_sub'),
		emailVerifiedAt: timestamptz('email_verified_at'),

		// Kept for manual abuse review only.
		ip: text('ip'),
		userAgent: text('user_agent'),

		createdAt: timestamptz('created_at').notNull().defaultNow(),
		updatedAt: timestamptz('updated_at').notNull().defaultNow()
	},
	(t) => [uniqueIndex('signups_lower_email').on(sql`lower(${t.email})`), uniqueIndex('signups_hca_sub').on(t.hcaSub)]
);

// Logged-in browsers (Hack Club Auth). The cookie holds a random token; only its hash is stored, so a database leak
// can't be replayed as logins. Logging out deletes the row.
export const sessions = pgTable(
	'sessions',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		tokenHash: text('token_hash').notNull(),
		hcaSub: text('hca_sub').notNull(),
		email: text('email').notNull(),
		givenName: text('given_name'),
		slackId: text('slack_id'),
		createdAt: timestamptz('created_at').notNull().defaultNow(),
		expiresAt: timestamptz('expires_at').notNull()
	},
	(t) => [uniqueIndex('sessions_token_hash').on(t.tokenHash)]
);

export type Signup = typeof signups.$inferSelect;
export type Session = typeof sessions.$inferSelect;
