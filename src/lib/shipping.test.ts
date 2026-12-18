import { expect, test } from 'vitest';
import { canShip } from './shipping.ts';

test('pioneers and admins ship early; once shipping opens, any account can', () => {
	const explorer = { pioneerAt: null };
	const pioneer = { pioneerAt: new Date() };
	const later = new Date(Date.now() + 60_000);
	expect([canShip(explorer, false, undefined), canShip(explorer, false, later)]).toEqual([false, false]);
	expect([canShip(pioneer, false, later), canShip(null, true, later)]).toEqual([true, true]);
	const earlier = new Date(Date.now() - 60_000);
	expect([canShip(explorer, false, earlier), canShip(null, false, earlier)]).toEqual([true, false]);
});
