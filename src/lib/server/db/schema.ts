import { sql } from 'drizzle-orm';
import { boolean, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const signups = pgTable(
	'signups',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		firstName: text('first_name').notNull(),
		email: text('email').notNull(), // trimmed and lowercased

		// https://studio.code.org/projects/<lab>/<id>, or empty for an email-only signup
		projectUrl: text('project_url').notNull(),
		projectLab: text('project_lab').notNull(),
		projectId: text('project_id').notNull(),

		ageConfirmed: boolean('age_confirmed').notNull(),

		// all null, or all set (line 2 optional)
		addressLine1: text('address_line1'),
		addressLine2: text('address_line2'),
		city: text('city'),
		state: text('state'),
		postalCode: text('postal_code'),
		country: text('country'),

		ref: text('ref'),
		utmSource: text('utm_source'),
		utmMedium: text('utm_medium'),
		utmCampaign: text('utm_campaign'),
		utmTerm: text('utm_term'),
		utmContent: text('utm_content'),

		// left out of the stats schema views
		excludedFromStats: boolean('excluded_from_stats').notNull().default(false),

		hcaSub: text('hca_sub'),
		emailVerifiedAt: timestamptz('email_verified_at'),

		// for manual abuse review only
		ip: text('ip'),
		userAgent: text('user_agent'),

		createdAt: timestamptz('created_at').notNull().defaultNow(),
		updatedAt: timestamptz('updated_at').notNull().defaultNow()
	},
	(t) => [uniqueIndex('signups_lower_email').on(sql`lower(${t.email})`), uniqueIndex('signups_hca_sub').on(t.hcaSub)]
);

export const workshopSignups = pgTable(
	'workshop_signups',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		firstName: text('first_name').notNull(),
		lastName: text('last_name').notNull(),
		email: text('email').notNull(), // trimmed and lowercased
		school: text('school').notNull(),
		role: text('role').notNull(),

		ref: text('ref'),
		utmSource: text('utm_source'),
		utmMedium: text('utm_medium'),
		utmCampaign: text('utm_campaign'),
		utmTerm: text('utm_term'),
		utmContent: text('utm_content'),

		// for manual abuse review only
		ip: text('ip'),
		userAgent: text('user_agent'),

		createdAt: timestamptz('created_at').notNull().defaultNow(),
		updatedAt: timestamptz('updated_at').notNull().defaultNow()
	},
	(t) => [uniqueIndex('workshop_signups_email').on(t.email)]
);

export const sessions = pgTable(
	'sessions',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		tokenHash: text('token_hash').notNull(), // sha-256 of the cookie token, so a leaked row can't be replayed as a login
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
export type WorkshopSignup = typeof workshopSignups.$inferSelect;
