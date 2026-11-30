import { parseProjectLink } from './project-link.ts';

// The signup form's fields and checks, shared by the public forms (/signup, which adds email and the age box, and
// the stickers star at /stickers, which asks only for the email and the project link) and the edit form on /status.
// Pure: no database, so it runs anywhere and is easy to test.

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
/** One message per field (its first problem), in the order the checks ran. */
export type Errors = Partial<Record<Field, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What was typed, normalized: trimmed, empty optional parts as null, email lowercased. */
export type SignupInput = {
	first_name: string | null;
	email: string;
	project_link: string; // as typed (trimmed), for re-showing the form
	age_confirmed: boolean;
} & Record<AddressField, string | null>;

export type SignupValues = SignupInput & {
	project_url: string | null;
	project_lab: string | null;
	project_id: string | null;
};

const text = (value: FormDataEntryValue | null | undefined) => (typeof value === 'string' ? value : '');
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
		// A checkbox sends "1" (or "on") only when ticked.
		age_confirmed: ['1', 'on', 'true'].includes(text(form.get('age_confirmed'))),
		...address
	};
}

/**
 * Which form a signup comes from: 'signup' (the full public form), 'stickers' (the public stickers form: just the email
 * and the Hour of AI project link), 'rsvp' (the landing page's email boxes, the RSVP and the hackathon trip's: just the
 * email) or 'status' (edits after logging in, which don't change the email or the age box).
 */
export type SignupForm = 'signup' | 'stickers' | 'rsvp' | 'status';

/**
 * Checks a signup from one of the forms. Returns the values with the project link parsed, and the errors (empty when
 * it's valid).
 */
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
	if ((form === 'signup' || form === 'status') && !values.first_name) add('first_name', 'Enter your first name.');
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
	// No address is fine (no stickers). Any part of one means the rest is needed too.
	if (ADDRESS_FIELDS.some((field) => values[field])) {
		for (const field of REQUIRED_ADDRESS_FIELDS) {
			if (!values[field]) add(field, 'Needed for stickers.');
		}
	}
	return { values, errors };
}

export const wantsStickers = (signup: { address_line1?: string | null; addressLine1?: string | null }) =>
	Boolean(signup.address_line1 ?? signup.addressLine1);
