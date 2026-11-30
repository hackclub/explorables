import { parseProjectLink } from './project-link.ts';

export const ADDRESS_FIELDS = ['address_line1', 'address_line2', 'city', 'state', 'postal_code', 'country'] as const;
const REQUIRED_ADDRESS_FIELDS = ADDRESS_FIELDS.filter((field) => field !== 'address_line2');
export type AddressField = (typeof ADDRESS_FIELDS)[number];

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

export type SignupForm = 'signup' | 'stickers' | 'rsvp' | 'status';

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
	if (form !== 'status') {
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
