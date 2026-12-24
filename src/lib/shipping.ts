export const canShip = (account: { pioneerAt: Date | null } | null, isAdmin: boolean, opens: Date | undefined) =>
	isAdmin || Boolean(account && ((opens && opens <= new Date()) || account.pioneerAt));

export const TOKENS_MAX = 50;
export const REASON_MAX = 2000;
export const JUSTIFICATION_MAX = 10_000;
export const HOURS_MAX = 1000;
export const SHIP_TEXT_MAX = 2000;
