import * as oidc from 'openid-client';
import { EMPTY_SHIPPING, fromOidcAddress, type Shipping } from '#lib/signup-form.ts';
import { dev } from '$app/env';
import { HACK_CLUB_AUTH_CLIENT_ID, HACK_CLUB_AUTH_CLIENT_SECRET, HACK_CLUB_AUTH_ISSUER } from '$app/env/private';

const SCOPES = 'openid email profile slack_id address phone birthdate verification_status';

// long enough to create a Hack Club Auth account and enter its emailed code
export const LOGIN_COOKIE_MAX_AGE = 60 * 60;

type PendingLogin = { state: string; nonce: string; verifier: string; next: string };
export type HcaIdentity = {
	sub: string;
	email: string;
	givenName: string | null;
	slackId: string | null;
	// only at login (sessions don't keep these)
	familyName?: string | null;
	birthdate?: string | null;
	verificationStatus?: string | null;
	yswsEligible?: boolean | null;
	shipping?: Shipping | null;
};

export const hcaConfigured = () => Boolean(HACK_CLUB_AUTH_CLIENT_ID && HACK_CLUB_AUTH_CLIENT_SECRET);

let configPromise: Promise<oidc.Configuration> | null = null;

export const loginHost = URL.canParse(HACK_CLUB_AUTH_ISSUER ?? '') ? new URL(HACK_CLUB_AUTH_ISSUER).host : undefined;

const isLocalMock = (issuer: URL) =>
	issuer.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(issuer.hostname);

// in dev the mock's pages go through the app's own address (vite.config.ts), so a preview link can log in too
const forBrowser = (url: URL) =>
	dev && isLocalMock(new URL(HACK_CLUB_AUTH_ISSUER)) ? `/__mock-hca${url.pathname}${url.search}` : url;

function config(): Promise<oidc.Configuration> {
	if (!HACK_CLUB_AUTH_CLIENT_ID || !HACK_CLUB_AUTH_CLIENT_SECRET) {
		throw new Error('Hack Club Auth is not configured');
	}
	if (!configPromise) {
		const issuer = new URL(HACK_CLUB_AUTH_ISSUER);
		const localMock = isLocalMock(issuer);
		configPromise = oidc
			.discovery(
				issuer,
				HACK_CLUB_AUTH_CLIENT_ID,
				HACK_CLUB_AUTH_CLIENT_SECRET,
				undefined,
				localMock ? { execute: [oidc.allowInsecureRequests] } : undefined
			)
			.catch((error) => {
				configPromise = null;
				throw error;
			});
	}
	return configPromise;
}

export async function startLogin(
	redirectUri: string,
	next: string
): Promise<{ url: URL | string; pending: PendingLogin }> {
	const pending: PendingLogin = {
		state: oidc.randomState(),
		nonce: oidc.randomNonce(),
		verifier: oidc.randomPKCECodeVerifier(),
		next
	};
	const url = oidc.buildAuthorizationUrl(await config(), {
		redirect_uri: redirectUri,
		scope: SCOPES,
		state: pending.state,
		nonce: pending.nonce,
		code_challenge: await oidc.calculatePKCECodeChallenge(pending.verifier),
		code_challenge_method: 'S256'
	});
	return { url: forBrowser(url), pending };
}

export async function finishLogin(callbackUrl: URL, pending: PendingLogin): Promise<HcaIdentity> {
	const tokens = await oidc.authorizationCodeGrant(await config(), callbackUrl, {
		pkceCodeVerifier: pending.verifier,
		expectedState: pending.state,
		expectedNonce: pending.nonce,
		idTokenExpected: true
	});
	const claims = tokens.claims();
	const email = typeof claims?.email === 'string' ? claims.email.trim().toLowerCase() : '';
	// Hack Club Auth's email claim is the account's primary email, always verified
	if (!claims || !email || claims.email_verified === false) {
		throw new Error('Hack Club Auth did not return a verified email');
	}
	const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);
	return {
		sub: claims.sub,
		email,
		givenName: text(claims.given_name),
		familyName: text(claims.family_name),
		birthdate: /^\d{4}-\d{2}-\d{2}$/.test(String(claims.birthdate)) ? String(claims.birthdate) : null,
		verificationStatus: text(claims.verification_status),
		yswsEligible: typeof claims.ysws_eligible === 'boolean' ? claims.ysws_eligible : null,
		slackId: text(claims.slack_id),
		shipping: shippingFrom(text(claims.name), fromOidcAddress(claims.address), text(claims.phone_number))
	};
}

const shippingFrom = (name: string | null, address: ReturnType<typeof fromOidcAddress>, phone: string | null) =>
	name || address || phone ? { ...EMPTY_SHIPPING, ...address, ship_name: name, phone } : null;

export function parsePendingLogin(value: string | undefined): PendingLogin | null {
	if (!value) return null;
	try {
		const parsed = JSON.parse(value);
		if (['state', 'nonce', 'verifier', 'next'].every((key) => typeof parsed?.[key] === 'string')) {
			return { state: parsed.state, nonce: parsed.nonce, verifier: parsed.verifier, next: parsed.next };
		}
	} catch {}
	return null;
}
