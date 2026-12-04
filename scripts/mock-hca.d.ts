export const MOCK_CLIENT_ID: string;
export const MOCK_CLIENT_SECRET: string;
export function startMockHca(port: number): Promise<{ issuer: string; close: () => Promise<void> }>;
