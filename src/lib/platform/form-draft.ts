// storage can be blocked or full
export function clearDraft(key: string) {
	try {
		localStorage.removeItem(key);
	} catch {}
}

export const saveDraft = (key: string) => (form: HTMLFormElement) => {
	const fields = [
		...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input:not([type=hidden]), textarea')
	];
	try {
		const saved = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, string>;
		for (const field of fields) field.value = saved[field.name] ?? field.value;
	} catch {}
	const save = () => {
		try {
			localStorage.setItem(key, JSON.stringify(Object.fromEntries(fields.map(({ name, value }) => [name, value]))));
		} catch {}
	};
	form.addEventListener('input', save);
	return () => form.removeEventListener('input', save);
};
