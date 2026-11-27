import * as oidc from 'openid-client';
import { HACK_CLUB_AUTH_CLIENT_ID, HACK_CLUB_AUTH_CLIENT_SECRET, HACK_CLUB_AUTH_ISSUER } from '$app/env/private';

// Log in with Hack Club Auth over OpenID Connect (https://auth.hackclub.com/docs/oidc-guide): authorization code flow
// with PKCE (S256), state and nonce. Hack Club Auth's email claim is the account's primary email, always verified.
//
// The redirect URI is built from each request's host (hooks.server.ts only answers for our own hosts), so localhost
// and each deployed host work with one config. Register each one with Hack Club Auth as https://<host>/auth/callback.

// slack_id identifies admins (ADMIN_SLACK_IDS); it's empty for accounts without Slack.
const SCOPES = 'openid email profile slack_id';

/** Short-lived cookie holding this browser's in-flight login (state, nonce, PKCE verifier, where to go next). */
export const LOGIN_COOKIE = 'rh_login';
// Long enough for a first-timer to create a Hack Club Auth account and wait for the emailed code in class.
export const LOGIN_COOKIE_MAX_AGE = 60 * 60;

export type PendingLogin = { state: string; nonce: string; verifier: string; next: string };
export type HcaIdentity = { sub: string; email: string; givenName: string | null; slackId: string | null };

export const hcaConfigured = () => Boolean(HACK_CLUB_AUTH_CLIENT_ID && HACK_CLUB_AUTH_CLIENT_SECRET);

let configPromise: Promise<oidc.Configuration> | null = null;

function config(): Promise<oidc.Configuration> {
	if (!HACK_CLUB_AUTH_CLIENT_ID || !HACK_CLUB_AUTH_CLIENT_SECRET) {
		throw new Error('Hack Club Auth is not configured');
	}
	if (!configPromise) {
		const issuer = new URL(HACK_CLUB_AUTH_ISSUER);
		// Only a local mock issuer (scripts/mock-hca.js) may use plain http.
		const localMock = issuer.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(issuer.hostname);
		configPromise = oidc
			.discovery(
				issuer,
				HACK_CLUB_AUTH_CLIENT_ID,
				HACK_CLUB_AUTH_CLIENT_SECRET,
				undefined,
				localMock ? { execute: [oidc.allowInsecureRequests] } : undefined
			)
			.catch((error) => {
				configPromise = null; // try discovery again on the next login
				throw error;
			});
	}
	return configPromise;
}

export async function startLogin(redirectUri: string, next: string): Promise<{ url: URL; pending: PendingLogin }> {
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
	return { url, pending };
}

export class LoginError extends Error {}

/** `callbackUrl` is the full URL Hack Club Auth redirected back to (with ?code&state). */
export async function finishLogin(callbackUrl: URL, pending: PendingLogin): Promise<HcaIdentity> {
	const tokens = await oidc.authorizationCodeGrant(await config(), callbackUrl, {
		pkceCodeVerifier: pending.verifier,
		expectedState: pending.state,
		expectedNonce: pending.nonce,
		idTokenExpected: true
	});
	const claims = tokens.claims();
	const email = typeof claims?.email === 'string' ? claims.email.trim().toLowerCase() : '';
	if (!claims || !email || claims.email_verified === false) {
		throw new LoginError('Hack Club Auth did not return a verified email');
	}
	const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);
	return { sub: claims.sub, email, givenName: text(claims.given_name), slackId: text(claims.slack_id) };
}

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
