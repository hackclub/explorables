import { sql } from 'drizzle-orm';
import {
	type AnyPgColumn,
	boolean,
	date,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	real,
	serial,
	text,
	timestamp,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';
import type { Shipping } from '#lib/signup-form.ts';

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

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
		// replaced by users.hca_shipping; dropped in a later migration, once no running server reads it
		shipping: jsonb('shipping').$type<Shipping>(),
		createdAt: timestamptz('created_at').notNull().defaultNow(),
		expiresAt: timestamptz('expires_at').notNull()
	},
	(t) => [uniqueIndex('sessions_token_hash').on(t.tokenHash)]
);

// everyone who gave us their email by RSVP or login (an account once they finish /welcome)
export const users = pgTable(
	'users',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		// null until they log in with Hack Club Auth
		hcaSub: text('hca_sub'),
		slackId: text('slack_id'),
		/** linked by slack id, by scripts/hackatime.js */
		hackatimeId: integer('hackatime_id'),
		// trimmed and lowercased, Hack Club Auth's at each login
		email: text('email'),
		emailVerifiedAt: timestamptz('email_verified_at'),
		firstName: text('first_name'),
		lastName: text('last_name'),
		birthdate: date('birthdate', { mode: 'string' }),
		verificationStatus: text('verification_status'),
		yswsEligible: boolean('ysws_eligible'),
		// null until they finish /welcome
		username: text('username'),
		rsvpAt: timestamptz('rsvp_at'),
		firstLoginAt: timestamptz('first_login_at'),
		welcomedAt: timestamptz('welcomed_at'),
		lastActiveAt: timestamptz('last_active_at'),
		// left out of stats and Airtable
		isTest: boolean('is_test').notNull().default(false),

		// from the RSVP form (the Hour of AI link is studio.code.org/projects/<lab>/<id>, not one of our projects)
		hourOfAiUrl: text('hour_of_ai_url'),
		hourOfAiLab: text('hour_of_ai_lab'),
		hourOfAiId: text('hour_of_ai_id'),
		ageConfirmed: boolean('age_confirmed'),
		// typed by someone not logged in, so kept apart from the shipping address
		rsvpAddressLine1: text('rsvp_address_line1'),
		rsvpAddressLine2: text('rsvp_address_line2'),
		rsvpCity: text('rsvp_city'),
		rsvpState: text('rsvp_state'),
		rsvpPostalCode: text('rsvp_postal_code'),
		rsvpCountry: text('rsvp_country'),
		rsvpRef: text('rsvp_ref'),
		rsvpUtmSource: text('rsvp_utm_source'),
		rsvpUtmMedium: text('rsvp_utm_medium'),
		rsvpUtmCampaign: text('rsvp_utm_campaign'),
		rsvpUtmTerm: text('rsvp_utm_term'),
		rsvpUtmContent: text('rsvp_utm_content'),
		// for manual abuse review only
		ip: text('ip'),
		userAgent: text('user_agent'),
		bio: text('bio').notNull().default(''),
		// the composer's rich_text blocks, null when the bio was typed without it
		bioBlocks: jsonb('bio_blocks').$type<unknown[]>(),
		location: text('location').notNull().default(''),
		// their answer to the welcome question, which also titled their first draft
		talkAbout: text('talk_about'),
		shipName: text('ship_name'),
		addressLine1: text('address_line1'),
		addressLine2: text('address_line2'),
		city: text('city'),
		state: text('state'),
		postalCode: text('postal_code'),
		country: text('country'),
		phone: text('phone'),
		/** the name, address and phone on their Hack Club Auth account at their latest login, in our field names */
		hcaShipping: jsonb('hca_shipping').$type<Shipping>(),
		// the attribution cookie's ref at first login (the earlier of this and rsvp_ref is credited)
		ref: text('ref'),
		// replaced by source_override; dropped in a later migration, once no running server reads it
		refOverride: text('ref_override'),
		// set by an admin over what the rules decide (source_detail), '' meaning Unknown; the raw values stay as they came
		sourceOverride: text('source_override'),
		// the button or link within that source, when an admin's choice has one
		sourceOverridePlacement: text('source_override_placement'),
		utmSource: text('utm_source'),
		utmMedium: text('utm_medium'),
		utmCampaign: text('utm_campaign'),
		utmTerm: text('utm_term'),
		utmContent: text('utm_content'),
		// their first visit, whatever brought them: the site that sent them, the page they landed on, and when
		firstReferrer: text('first_referrer'),
		firstLanding: text('first_landing'),
		firstVisitAt: timestamptz('first_visit_at'),
		// when their Hack Club Slack account was made, from Argus; 'month' when only the month is known
		slackCreatedAt: timestamptz('slack_created_at'),
		slackCreatedPrecision: text('slack_created_precision'),
		/** a Slack user token with chat:write that comments post with, encrypted (see slack.ts) */
		slackToken: text('slack_token'),
		/** an admin let them ship before shipping opens to everyone */
		pioneerAt: timestamptz('pioneer_at'),
		featuredProjectId: integer('featured_project_id').references((): AnyPgColumn => projects.id, {
			onDelete: 'set null'
		}),
		createdAt: timestamptz('created_at').notNull().defaultNow(),
		updatedAt: timestamptz('updated_at').notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('users_hca_sub').on(t.hcaSub),
		uniqueIndex('users_lower_username').on(sql`lower(${t.username})`),
		// one never-logged-in row per email (logged-in rows can share one)
		uniqueIndex('users_unclaimed_email').on(sql`lower(${t.email})`).where(sql`${t.hcaSub} is null`),
		index('users_lower_email').on(sql`lower(${t.email})`),
		index('users_last_active_at').on(t.lastActiveAt)
	]
);

export const projects = pgTable(
	'projects',
	{
		id: serial('id').primaryKey(),
		/** the id in urls, random so it doesn't reveal how many projects exist */
		publicId: text('public_id').notNull(),
		title: text('title').notNull(),
		description: text('description').notNull().default(''),
		inspiration: text('inspiration').notNull().default(''),
		playUrl: text('play_url').notNull().default(''),
		sourceUrl: text('source_url').notNull().default(''),
		thumbnailKey: text('thumbnail_key'),
		// when each was first filled in (clearing it later keeps the date)
		playUrlAddedAt: timestamptz('play_url_added_at'),
		sourceUrlAddedAt: timestamptz('source_url_added_at'),
		thumbnailAddedAt: timestamptz('thumbnail_added_at'),
		descriptionAddedAt: timestamptz('description_added_at'),
		inspirationAddedAt: timestamptz('inspiration_added_at'),
		embed: boolean('embed').notNull().default(true),
		tags: text('tags').array().notNull().default(sql`'{}'::text[]`),
		// public since a ship of it was approved
		approvedAt: timestamptz('approved_at'),
		/** made it, so can remove teammates (passes on if they leave) */
		createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
		/** the secret in the team's invite link, null once reset until the page asks again */
		inviteCode: text('invite_code'),
		/** made elsewhere and shown as an example, credited to this name (set by hand) */
		exampleBy: text('example_by'),

		featuredAt: timestamptz('featured_at'),

		// the comments thread, posted when it's approved
		slackChannel: text('slack_channel'),
		slackThreadTs: text('slack_thread_ts'),
		/** why posting the thread failed, until an admin posts it again */
		slackError: text('slack_error'),

		createdAt: timestamptz('created_at').notNull().defaultNow(),
		updatedAt: timestamptz('updated_at').notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('projects_public_id').on(t.publicId),
		uniqueIndex('projects_invite_code').on(t.inviteCode),
		uniqueIndex('projects_slack_thread').on(t.slackChannel, t.slackThreadTs),
		index('projects_approved_at').on(t.approvedAt),
		index('projects_tags').using('gin', t.tags)
	]
);

export const projectAuthors = pgTable(
	'project_authors',
	{
		projectId: integer('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		position: integer('position').notNull().default(0),
		/** what they did on it, in their words, seen only by them and admins */
		contribution: text('contribution'),
		createdAt: timestamptz('created_at').notNull().defaultNow()
	},
	(t) => [primaryKey({ columns: [t.projectId, t.userId] }), index('project_authors_user').on(t.userId)]
);

const reaction = (name: string) =>
	pgTable(
		name,
		{
			projectId: integer('project_id')
				.notNull()
				.references(() => projects.id, { onDelete: 'cascade' }),
			userId: uuid('user_id')
				.notNull()
				.references(() => users.id, { onDelete: 'cascade' }),
			createdAt: timestamptz('created_at').notNull().defaultNow()
		},
		(t) => [primaryKey({ columns: [t.projectId, t.userId] }), index(`${name}_user`).on(t.userId)]
	);
export const likes = reaction('likes');
export const favorites = reaction('favorites');

// one row per page visit (seconds grows while the project stays on screen)
export const projectViews = pgTable(
	'project_views',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		projectId: integer('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
		visitorId: text('visitor_id').notNull(),
		/** a keyed hash of the viewer's network (an IPv4 address or IPv6 /64), null on older views */
		ipKey: text('ip_key'),
		/** the viewer's address, encrypted (src/lib/server/ip.ts) so it can be read back to weed out proxies */
		ip: text('ip'),
		seconds: integer('seconds').notNull().default(0),
		createdAt: timestamptz('created_at').notNull().defaultNow(),
		updatedAt: timestamptz('updated_at').notNull().defaultNow()
	},
	(t) => [index('project_views_project').on(t.projectId)]
);

// replies in a project's Slack thread, kept current by Slack's events
/** a Slack reaction: who reacted, and how many did when Slack stopped listing them */
export type Reaction = { name: string; users: string[]; count: number };

export const comments = pgTable(
	'comments',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		projectId: integer('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		ts: text('ts').notNull(),
		slackUserId: text('slack_user_id').notNull(),
		text: text('text').notNull().default(''),
		blocks: jsonb('blocks').$type<unknown[]>(),
		reactions: jsonb('reactions').$type<Reaction[]>().notNull().default([]),
		editedAt: timestamptz('edited_at'),
		deletedAt: timestamptz('deleted_at'),
		createdAt: timestamptz('created_at').notNull(),
		updatedAt: timestamptz('updated_at').notNull().defaultNow()
	},
	(t) => [uniqueIndex('comments_project_ts').on(t.projectId, t.ts)]
);

// display names of Slack users without an account here
export const slackUsers = pgTable('slack_users', {
	slackId: text('slack_id').primaryKey(),
	name: text('name').notNull(),
	updatedAt: timestamptz('updated_at').notNull().defaultNow()
});

// each Slack user's small profile picture on Slack's CDN, served through /avatars
export const slackAvatars = pgTable('slack_avatars', {
	slackId: text('slack_id').primaryKey(),
	url: text('url').notNull(),
	updatedAt: timestamptz('updated_at').notNull().defaultNow()
});

// everyone known to have been in a channel, so the bot never adds them to it again
export const channelJoins = pgTable(
	'channel_joins',
	{
		channel: text('channel').notNull(),
		slackId: text('slack_id').notNull(),
		joinedAt: timestamptz('joined_at').notNull().defaultNow()
	},
	(t) => [primaryKey({ columns: [t.channel, t.slackId] })]
);

// each time a project is shipped, with the review of that ship
export type SlackMessageRef = { channel: string; ts: string };

export const ships = pgTable(
	'ships',
	{
		id: serial('id').primaryKey(),
		projectId: integer('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		shippedBy: uuid('shipped_by').references(() => users.id, { onDelete: 'set null' }),
		// what the team filled in, null on ships from before they were asked
		hoursSpent: real('hours_spent'),
		aiDeclaration: text('ai_declaration'),
		comments: text('comments'),
		// null until reviewed
		decision: text('decision', { enum: ['approved', 'sent_back'] }),
		// replaced by hours; dropped in a later migration, once no running server reads it
		minutes: integer('minutes'),
		/** hours of work the reviewer approved, with the technical features and reasoning the Unified database asks for */
		hours: real('hours'),
		technicalFeatures: text('technical_features'),
		justification: text('justification'),
		/** why fewer hours were approved than were tracked or claimed */
		deflation: text('deflation'),
		tokens: integer('tokens'),
		reason: text('reason'),
		reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
		reviewedAt: timestamptz('reviewed_at'),
		/** the dms that said it was sent back, deleted if that's undone */
		sentBackDms: jsonb('sent_back_dms').$type<SlackMessageRef[]>(),
		// hackatime time on the matched projects from the challenge's start to this ship
		hackatimeProjects: text('hackatime_projects').array(),
		hackatimeSeconds: integer('hackatime_seconds'),
		hackatimeAt: timestamptz('hackatime_at'),
		createdAt: timestamptz('created_at').notNull().defaultNow()
	},
	(t) => [index('ships_project').on(t.projectId, t.createdAt)]
);

/** reviewers' labels on a project, seen only by admins */
export const projectFlags = pgTable(
	'project_flags',
	{
		id: serial('id').primaryKey(),
		projectId: integer('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		flag: text('flag').notNull(),
		note: text('note'),
		setBy: uuid('set_by').references(() => users.id, { onDelete: 'set null' }),
		byClaude: boolean('by_claude').notNull().default(false),
		createdAt: timestamptz('created_at').notNull().defaultNow()
	},
	(t) => [index('project_flags_project').on(t.projectId), index('project_flags_flag').on(t.flag)]
);

/** reviewers' free-form notes on a project, seen only by admins */
export const reviewNotes = pgTable('review_notes', {
	projectId: integer('project_id')
		.primaryKey()
		.references(() => projects.id, { onDelete: 'cascade' }),
	text: text('text').notNull(),
	updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
	updatedAt: timestamptz('updated_at').notNull().defaultNow()
});

export const prizeClaims = pgTable(
	'prize_claims',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		prize: text('prize').notNull(),
		quantity: integer('quantity').notNull(),
		tokens: integer('tokens').notNull(),
		/** for prizes that come in sizes */
		size: text('size'),
		shipName: text('ship_name').notNull(),
		addressLine1: text('address_line1').notNull(),
		addressLine2: text('address_line2'),
		city: text('city').notNull(),
		state: text('state').notNull(),
		postalCode: text('postal_code').notNull(),
		country: text('country').notNull(),
		phone: text('phone').notNull(),
		createdAt: timestamptz('created_at').notNull().defaultNow()
	},
	(t) => [index('prize_claims_user').on(t.userId)]
);

export type Session = typeof sessions.$inferSelect;
export type Person = typeof users.$inferSelect;
export type User = Person & { username: string; welcomedAt: Date };
export type Project = typeof projects.$inferSelect;
export type Ship = typeof ships.$inferSelect;
export type ProjectFlag = typeof projectFlags.$inferSelect;

// every Eastern day someone logged in was on the site
export const userDays = pgTable(
	'user_days',
	{
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		day: date('day', { mode: 'string' }).notNull()
	},
	(t) => [primaryKey({ columns: [t.userId, t.day] }), index('user_days_day').on(t.day)]
);
