export const USERNAME = /^[A-Za-z0-9_-]{3,20}$/;
export const NOT_USERNAME_CHARACTERS = /[^A-Za-z0-9_-]/g;
/** /users/<slack id> goes to that person, so no username may look like one */
export const SLACK_ID = /^[UW]\d[A-Z0-9]{7,}$/i;

export function usernameFormatProblem(username: string): string | null {
	if (!username) return 'Pick a username.';
	if (!USERNAME.test(username)) return 'Use 3-20 letters, numbers, dashes or underscores.';
	if (SLACK_ID.test(username)) return 'That looks like a Slack ID.';
	return null;
}
