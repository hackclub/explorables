import { parseProjectLink } from './project-link.ts';

export const ADDRESS_FIELDS = ['address_line1', 'address_line2', 'city', 'state', 'postal_code', 'country'] as const;
const REQUIRED_ADDRESS_FIELDS = ADDRESS_FIELDS.filter((field) => field !== 'address_line2');
export type AddressField = (typeof ADDRESS_FIELDS)[number];
export const ADDRESS_LABELS: Record<AddressField, [label: string, autocomplete: HTMLInputElement['autocomplete']]> = {
	address_line1: ['Address', 'address-line1'],
	address_line2: ['Address line 2', 'address-line2'],
	city: ['City', 'address-level2'],
	state: ['State / region', 'address-level1'],
	postal_code: ['ZIP / postal code', 'postal-code'],
	country: ['Country', 'country-name']
};

export const MAX_LENGTH = {
	first_name: 100,
	email: 254,
	project_link: 500,
	address_line1: 200,
	address_line2: 200,
	city: 100,
	state: 100,
	postal_code: 20,
	country: 100
} as const;

type Address = Record<AddressField, string | null>;

/** where a prize goes: the address plus who it's for (any name they like) and a phone for the carrier */
export const SHIPPING_FIELDS = ['ship_name', ...ADDRESS_FIELDS, 'phone'] as const;
export type ShippingField = (typeof SHIPPING_FIELDS)[number];
export type Shipping = Record<ShippingField, string | null>;
export type ShippingErrors = Partial<Record<ShippingField, string>>;
export const EMPTY_SHIPPING = Object.fromEntries(SHIPPING_FIELDS.map((field) => [field, null])) as Shipping;
export const SHIPPING_MAX: Record<ShippingField, number> = { ship_name: 100, ...MAX_LENGTH, phone: 30 };
export const SHIPPING_LABELS: Record<ShippingField, [label: string, autocomplete: HTMLInputElement['autocomplete']]> = {
	ship_name: ['Name', 'name'],
	...ADDRESS_LABELS,
	phone: ['Phone', 'tel']
};

export const readShipping = (form: FormData): Shipping =>
	Object.fromEntries(
		SHIPPING_FIELDS.map((field) => [field, (form.get(field)?.toString() ?? '').trim() || null])
	) as Shipping;

/** everything but address line 2 is required */
export function validateShipping(shipping: Shipping): ShippingErrors {
	const errors: ShippingErrors = {};
	for (const field of SHIPPING_FIELDS) {
		if ((shipping[field] ?? '').length > SHIPPING_MAX[field]) {
			errors[field] = `Too long (max ${SHIPPING_MAX[field]} characters).`;
		} else if (!shipping[field] && field !== 'address_line2') errors[field] = 'Needed to ship your prize.';
	}
	return errors;
}

/** an OIDC address claim in our fields; a second line of street_address becomes line 2 */
export function fromOidcAddress(claim: unknown): Address | null {
	if (!claim || typeof claim !== 'object') return null;
	const text = (key: string) => {
		const value = (claim as Record<string, unknown>)[key];
		return typeof value === 'string' && value.trim() ? value.trim() : null;
	};
	const [line1, ...rest] = (text('street_address') ?? '').split(/\r?\n/).map((line) => line.trim());
	if (!line1) return null;
	return {
		address_line1: line1,
		address_line2: rest.filter(Boolean).join(', ') || null,
		city: text('locality'),
		state: text('region'),
		postal_code: text('postal_code'),
		country: text('country')
	};
}

export type Field = 'first_name' | 'email' | 'project_link' | 'age_confirmed' | AddressField;
// each field's first problem, in check order
export type Errors = Partial<Record<Field, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type SignupInput = {
	first_name: string | null;
	email: string;
	project_link: string;
	age_confirmed: boolean;
} & Record<AddressField, string | null>;

export type SignupValues = SignupInput & {
	project_url: string | null;
	project_lab: string | null;
	project_id: string | null;
};

const text = (value: FormDataEntryValue | null) => (typeof value === 'string' ? value : '');
const presence = (value: string) => value.trim() || null;

export function readSignupForm(form: FormData): SignupInput {
	const address = Object.fromEntries(ADDRESS_FIELDS.map((field) => [field, presence(text(form.get(field)))])) as Record<
		AddressField,
		string | null
	>;
	return {
		first_name: presence(text(form.get('first_name'))),
		email: text(form.get('email')).trim().toLowerCase(),
		project_link: text(form.get('project_link')).trim(),
		age_confirmed: ['1', 'on', 'true'].includes(text(form.get('age_confirmed'))),
		...address
	};
}

export type SignupForm = 'signup' | 'stickers' | 'rsvp' | 'settings';

export function validateSignup(
	input: SignupInput,
	{ form }: { form: SignupForm }
): { values: SignupValues; errors: Errors } {
	const link = parseProjectLink(input.project_link);
	const values: SignupValues = {
		...input,
		project_url: link?.url ?? null,
		project_lab: link?.lab ?? null,
		project_id: link?.id ?? null
	};
	const errors: Errors = {};
	const add = (field: Field, message: string) => {
		errors[field] ??= message;
	};

	for (const [field, max] of Object.entries(MAX_LENGTH) as [keyof typeof MAX_LENGTH, number][]) {
		if ((values[field] ?? '').length > max) add(field, `Too long (max ${max} characters).`);
	}
	if (form !== 'settings') {
		if (!values.email) add('email', 'Enter your email.');
		else if (!EMAIL.test(values.email)) add('email', 'Not an email address.');
	}
	if (form === 'signup' && !values.age_confirmed) add('age_confirmed', 'You must be 13-18.');
	if (form === 'stickers') {
		if (!values.project_link) add('project_link', 'Paste your Hour of AI project link.');
		else if (!values.project_url) add('project_link', 'Not a studio.code.org project link.');
	} else if (form !== 'rsvp') {
		if (!values.project_link) add('project_link', 'Paste your project link.');
		else if (!values.project_url) add('project_link', 'Not an AI Makerspace link. Use the Share button.');
	}
	if (ADDRESS_FIELDS.some((field) => values[field])) {
		for (const field of REQUIRED_ADDRESS_FIELDS) {
			if (!values[field]) add(field, 'Needed for stickers.');
		}
	}
	return { values, errors };
}

export const wantsStickers = (values: SignupValues) => Boolean(values.address_line1);
