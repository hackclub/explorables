const checks = new Set<() => boolean>();

/** registers typing a reload would lose and returns the unregister function */
export function trackUnsent(check: () => boolean) {
	checks.add(check);
	return () => {
		checks.delete(check);
	};
}

export const hasUnsent = () => [...checks].some((check) => check());
