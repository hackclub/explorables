import type { Shipping } from './signup-form.ts';

export type AddressSuggestion = {
	label: string;
	fields: Pick<Shipping, 'address_line1' | 'city' | 'state' | 'postal_code' | 'country'>;
};

type PhotonProperties = Partial<
	Record<
		'name' | 'housenumber' | 'street' | 'city' | 'district' | 'locality' | 'state' | 'postcode' | 'country',
		string
	>
>;

export function toSuggestion(properties: PhotonProperties): AddressSuggestion | null {
	const street = [properties.housenumber, properties.street].filter(Boolean).join(' ');
	const line1 = street || properties.name;
	if (!line1) return null;
	const city = properties.city ?? properties.locality ?? properties.district ?? null;
	const fields = {
		address_line1: line1,
		city,
		state: properties.state ?? null,
		postal_code: properties.postcode ?? null,
		country: properties.country ?? null
	};
	const label = [line1, city, properties.state, properties.postcode, properties.country].filter(Boolean).join(', ');
	return { label, fields };
}

/** addresses from Photon (OpenStreetMap data); empty on any failure */
export async function lookupAddress(query: string, signal: AbortSignal): Promise<AddressSuggestion[]> {
	const url = new URL('https://photon.komoot.io/api/');
	url.search = new URLSearchParams([
		['q', query],
		['limit', '6'],
		['lang', 'en'],
		['layer', 'house'],
		['layer', 'street']
	]).toString();
	try {
		const response = await fetch(url, { signal });
		if (!response.ok) return [];
		const { features } = (await response.json()) as { features?: { properties?: PhotonProperties }[] };
		const seen = new Set<string>();
		return (features ?? []).flatMap(({ properties }) => {
			const suggestion = properties && toSuggestion(properties);
			if (!suggestion || seen.has(suggestion.label)) return [];
			seen.add(suggestion.label);
			return [suggestion];
		});
	} catch {
		return [];
	}
}
