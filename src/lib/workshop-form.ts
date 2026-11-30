export const WORKSHOP_FIELDS = ['first_name', 'last_name', 'email', 'school', 'role'] as const;
export type WorkshopField = (typeof WORKSHOP_FIELDS)[number];
export type WorkshopInput = Record<WorkshopField, string>;
export type WorkshopErrors = Partial<Record<WorkshopField, string>>;

export const WORKSHOP_MAX_LENGTH: Record<WorkshopField, number> = {
	first_name: 100,
	last_name: 100,
	email: 254,
	school: 200,
	role: 200
};

const MISSING: Record<WorkshopField, string> = {
	first_name: 'Enter your first name.',
	last_name: 'Enter your last name.',
	email: 'Enter your email.',
	school: 'Enter your school.',
	role: 'Enter your role.'
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function readWorkshopForm(form: FormData): WorkshopInput {
	const text = (field: WorkshopField) => {
		const value = form.get(field);
		return typeof value === 'string' ? value.trim() : '';
	};
	return {
		first_name: text('first_name'),
		last_name: text('last_name'),
		email: text('email').toLowerCase(),
		school: text('school'),
		role: text('role')
	};
}

export function validateWorkshop(input: WorkshopInput): WorkshopErrors {
	const errors: WorkshopErrors = {};
	for (const field of WORKSHOP_FIELDS) {
		if (!input[field]) errors[field] = MISSING[field];
		else if (input[field].length > WORKSHOP_MAX_LENGTH[field])
			errors[field] = `Too long (max ${WORKSHOP_MAX_LENGTH[field]} characters).`;
	}
	if (!errors.email && !EMAIL.test(input.email)) errors.email = 'Not an email address.';
	return errors;
}
