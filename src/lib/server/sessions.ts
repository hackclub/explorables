import { createHash, randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from './db/index.ts';
import { type Session, sessions } from './db/schema.ts';
import type { HcaIdentity } from './hca.ts';

// Who's logged in: a random token in an httpOnly cookie, looked up by its hash. 30 days, like before.
export const SESSION_COOKIE = 'rh_session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

const hash = (token: string) => createHash('sha256').update(token).digest('base64url');

/** Returns the raw token for the cookie; only its hash is stored. */
export async function createSession(identity: HcaIdentity): Promise<string> {
	const token = randomBytes(32).toString('base64url');
	await db.insert(sessions).values({
		tokenHash: hash(token),
		hcaSub: identity.sub,
		email: identity.email,
		givenName: identity.givenName,
		slackId: identity.slackId,
		expiresAt: new Date(Date.now() + SESSION_MAX_AGE * 1000)
	});
	return token;
}

export async function findSession(token: string): Promise<Session | null> {
	const [session] = await db
		.select()
		.from(sessions)
		.where(eq(sessions.tokenHash, hash(token)))
		.limit(1);
	if (!session) return null;
	if (session.expiresAt.getTime() <= Date.now()) {
		await db.delete(sessions).where(eq(sessions.id, session.id));
		return null;
	}
	return session;
}

export async function deleteSession(token: string | undefined): Promise<void> {
	if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hash(token)));
}
