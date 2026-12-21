export const MOCK_CLIENT_ID: string;
export const MOCK_CLIENT_SECRET: string;
export function startMockHca(
	port: number,
	options?: {
		/** the existing account to log in as, so a copied database keeps its people */
		findAccount?: (email: string, slackId: string | null) => Promise<{ sub: string; slackId: string | null } | null>;
	}
): Promise<{ issuer: string; close: () => Promise<void> }>;
