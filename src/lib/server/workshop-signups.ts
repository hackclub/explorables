import { sql } from 'drizzle-orm';
import type { Attribution } from '#lib/attribution.ts';
import type { WorkshopInput } from '#lib/workshop-form.ts';
import { fillCampaign } from './campaign.ts';
import { db } from './db/index.ts';
import { workshopSignups } from './db/schema.ts';

// the form takes no login, so signing up again with the same email only fills in what the first one left blank
export async function saveWorkshopSignup(
	input: WorkshopInput,
	extra: { attribution: Attribution; ip: string | null; userAgent: string | null }
): Promise<void> {
	const { attribution: a } = extra;
	const campaign = {
		ref: a.ref ?? null,
		utmSource: a.utm_source ?? null,
		utmMedium: a.utm_medium ?? null,
		utmCampaign: a.utm_campaign ?? null,
		utmTerm: a.utm_term ?? null,
		utmContent: a.utm_content ?? null
	};
	const details = {
		firstName: input.first_name,
		lastName: input.last_name,
		school: input.school,
		role: input.role,
		ip: extra.ip,
		userAgent: extra.userAgent?.slice(0, 500) ?? null
	};
	await db
		.insert(workshopSignups)
		.values({
			email: input.email,
			...details,
			...campaign
		})
		.onConflictDoUpdate({
			target: workshopSignups.email,
			set: {
				firstName: sql`coalesce(nullif(${workshopSignups.firstName}, ''), excluded.first_name)`,
				lastName: sql`coalesce(nullif(${workshopSignups.lastName}, ''), excluded.last_name)`,
				school: sql`coalesce(nullif(${workshopSignups.school}, ''), excluded.school)`,
				role: sql`coalesce(nullif(${workshopSignups.role}, ''), excluded.role)`,
				...fillCampaign(
					{
						ref: workshopSignups.ref,
						utmSource: workshopSignups.utmSource,
						utmMedium: workshopSignups.utmMedium,
						utmCampaign: workshopSignups.utmCampaign,
						utmTerm: workshopSignups.utmTerm,
						utmContent: workshopSignups.utmContent
					},
					campaign
				),
				updatedAt: new Date()
			}
		});
}
