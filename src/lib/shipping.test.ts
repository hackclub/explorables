import { expect, test } from 'vitest';
import { canShip } from './shipping.ts';

test('pioneers and admins ship early; once shipping opens, any account can', () => {
	const explorer = { pioneerAt: null };
	const pioneer = { pioneerAt: new Date() };
	expect([canShip(explorer, false, false), canShip(pioneer, false, false), canShip(null, true, false)]).toEqual([
		false,
		true,
		true
	]);
	expect([canShip(explorer, false, true), canShip(null, false, true)]).toEqual([true, false]);
});
