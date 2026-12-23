import { describe, expect, test } from 'vitest';
import { addShip, createProject, createUser } from '../../../tests/helpers/db.ts';
import { db } from './db/index.ts';
import { prizeClaims } from './db/schema.ts';
import { SHIRT, SHIRT_DEADLINE } from './prize-list.ts';
import { shirtListing } from './prizes.ts';

const BEFORE = new Date(SHIRT_DEADLINE.getTime() - 1000);
const AFTER = new Date(SHIRT_DEADLINE.getTime() + 1000);
const FREE_FOR_NOW = { label: 'free for now', locked: false };
const LOCKED = { label: 'Ship now to claim', locked: true };
const COSTS_A_TOKEN = { label: null, locked: false };

describe('the shirt on the prizes list', () => {
	test('is free for now to those who shipped in time and locked to the rest until the deadline, then costs them a token', async () => {
		const early = await createUser('ada');
		const late = await createUser('grace');
		await addShip((await createProject(early.id)).id, { decision: 'approved', tokens: 1, createdAt: BEFORE });
		await addShip((await createProject(late.id)).id, { decision: 'approved', tokens: 1, createdAt: AFTER });

		expect(await shirtListing(early.id, BEFORE)).toEqual(FREE_FOR_NOW);
		expect(await shirtListing(late.id, BEFORE)).toEqual(LOCKED);
		expect(await shirtListing(null, BEFORE)).toEqual(LOCKED);

		expect(await shirtListing(early.id, AFTER)).toEqual({ label: 'free', locked: false });
		expect(await shirtListing(late.id, AFTER)).toEqual(COSTS_A_TOKEN);
		expect(await shirtListing(null, AFTER)).toEqual(COSTS_A_TOKEN);
	});

	test('once the free one is claimed, more cost a token', async () => {
		const ada = await createUser('ada');
		await addShip((await createProject(ada.id)).id, { decision: 'approved', tokens: 1, createdAt: BEFORE });
		await db.insert(prizeClaims).values({
			userId: ada.id,
			prize: SHIRT,
			quantity: 1,
			tokens: 0,
			size: 'M',
			shipName: 'Ada',
			addressLine1: '15 Falls Rd',
			city: 'Shelburne',
			state: 'VT',
			postalCode: '05482',
			country: 'US',
			phone: '555-0100'
		});
		expect(await shirtListing(ada.id, BEFORE)).toEqual(COSTS_A_TOKEN);
	});
});
