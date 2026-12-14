export const USERNAME = /^[A-Za-z0-9_-]{3,20}$/;
export const NOT_USERNAME_CHARACTERS = /[^A-Za-z0-9_-]/g;

export function usernameFormatProblem(username: string): string | null {
	if (!username) return 'Pick a username.';
	if (!USERNAME.test(username)) return 'Use 3-20 letters, numbers, dashes or underscores.';
	return null;
}
