export const canShip = (account: { pioneerAt: Date | null } | null, isAdmin: boolean, open: boolean) =>
	isAdmin || Boolean(account && (open || account.pioneerAt));

export const MINUTES_MAX = 6000;
export const TOKENS_MAX = 50;
export const REASON_MAX = 2000;
