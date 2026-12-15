import type { Login } from './db/schema.ts';

// a person's RSVP, read off their row
export const rsvpOf = (row: Login) => ({
	id: row.id,
	email: row.email ?? '',
	firstName: row.firstName ?? '',
	hcaSub: row.hcaSub,
	projectUrl: row.hourOfAiUrl ?? '',
	projectLab: row.hourOfAiLab ?? '',
	projectId: row.hourOfAiId ?? '',
	ageConfirmed: row.ageConfirmed ?? false,
	addressLine1: row.rsvpAddressLine1,
	addressLine2: row.rsvpAddressLine2,
	city: row.rsvpCity,
	state: row.rsvpState,
	postalCode: row.rsvpPostalCode,
	country: row.rsvpCountry,
	ref: row.rsvpRef,
	utmSource: row.rsvpUtmSource,
	utmMedium: row.rsvpUtmMedium,
	utmCampaign: row.rsvpUtmCampaign,
	utmTerm: row.rsvpUtmTerm,
	utmContent: row.rsvpUtmContent,
	ip: row.ip,
	userAgent: row.userAgent,
	emailVerifiedAt: row.emailVerifiedAt,
	excludedFromStats: row.isTest,
	createdAt: row.rsvpAt ?? row.createdAt
});
export type Rsvp = ReturnType<typeof rsvpOf>;
