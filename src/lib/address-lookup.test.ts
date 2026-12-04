import { expect, test } from 'vitest';
import { toSuggestion } from './address-lookup.ts';

test('a Photon result becomes the address fields', () => {
	expect(
		toSuggestion({
			housenumber: '15',
			street: 'Falls Road',
			city: 'Shelburne',
			state: 'VT',
			postcode: '05482',
			country: 'United States'
		})
	).toEqual({
		label: '15 Falls Road, Shelburne, VT, 05482, United States',
		fields: {
			address_line1: '15 Falls Road',
			city: 'Shelburne',
			state: 'VT',
			postal_code: '05482',
			country: 'United States'
		}
	});
	expect(toSuggestion({ name: 'MG Road', locality: 'Bengaluru', country: 'India' })?.fields).toMatchObject({
		address_line1: 'MG Road',
		city: 'Bengaluru',
		postal_code: null
	});
	expect(toSuggestion({ city: 'Shelburne' })).toBeNull();
});
