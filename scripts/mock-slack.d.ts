export const MOCK_SLACK: {
	botToken: string;
	clientId: string;
	clientSecret: string;
	signingSecret: string;
	team: string;
	botUser: string;
};
export function startMockSlack(
	port: number,
	options?: { eventsUrl?: string }
): Promise<{ url: string; close: () => Promise<void> }>;
