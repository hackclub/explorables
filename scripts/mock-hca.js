// A local stand-in for Hack Club Auth, for trying the login flow without real credentials, and for the tests. Dev only:
// the Docker image doesn't include it.
//
//   pnpm mock-hca          # listens on http://localhost:4400
//   HACK_CLUB_AUTH_ISSUER=http://localhost:4400 HACK_CLUB_AUTH_CLIENT_ID=mock HACK_CLUB_AUTH_CLIENT_SECRET=mock-secret pnpm dev
//
// /oauth/authorize shows a one-field form ("log in as <email>"); add &login_as=<email> to skip it. Optional extras for
// the account: &slack_id=U... (else one is made from the email), &given_name=... (else the email's name part) and
// &sub=... (else a stable random one per email). Like the real one (Doorkeeper), it checks client_secret_post /
// basic, redirect_uri, and the PKCE S256 challenge.
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';

export const MOCK_CLIENT_ID = 'mock';
export const MOCK_CLIENT_SECRET = 'mock-secret';

/** Starts the mock on `port`; resolves to { issuer, close }. */
export async function startMockHca({ port = 4400 } = {}) {
	const issuer = `http://localhost:${port}`;
	const { privateKey, publicKey } = await generateKeyPair('RS256');
	const jwk = { ...(await exportJWK(publicKey)), kid: 'mock', alg: 'RS256', use: 'sig' };

	/** code -> the account and the request it was issued for */
	const codes = new Map();
	/** email -> stable sub, so logging in twice as the same email is the same account */
	const subs = new Map();

	const json = (res, status, body) => {
		res.writeHead(status, { 'content-type': 'application/json' });
		res.end(JSON.stringify(body));
	};
	const readBody = (req) =>
		new Promise((resolve) => {
			let data = '';
			req.on('data', (chunk) => {
				data += chunk;
			});
			req.on('end', () => resolve(new URLSearchParams(data)));
		});

	function issueCode(params, email) {
		const code = randomBytes(16).toString('base64url');
		if (!subs.has(email)) subs.set(email, `ident!${randomUUID().slice(0, 8)}`);
		codes.set(code, {
			email,
			sub: params.get('sub') || subs.get(email),
			givenName: params.get('given_name') || email.split('@')[0],
			slackId:
				params.get('slack_id') || `U${createHash('sha256').update(email).digest('hex').slice(0, 9).toUpperCase()}`,
			redirectUri: params.get('redirect_uri'),
			challenge: params.get('code_challenge'),
			nonce: params.get('nonce'),
			expires: Date.now() + 60_000
		});
		const back = new URL(params.get('redirect_uri'));
		back.searchParams.set('code', code);
		if (params.get('state')) back.searchParams.set('state', params.get('state'));
		return back.toString();
	}

	const server = createServer(async (req, res) => {
		const url = new URL(req.url, issuer);

		if (url.pathname === '/.well-known/openid-configuration') {
			return json(res, 200, {
				issuer,
				authorization_endpoint: `${issuer}/oauth/authorize`,
				token_endpoint: `${issuer}/oauth/token`,
				userinfo_endpoint: `${issuer}/oauth/userinfo`,
				jwks_uri: `${issuer}/oauth/discovery/keys`,
				response_types_supported: ['code'],
				subject_types_supported: ['public'],
				id_token_signing_alg_values_supported: ['RS256'],
				scopes_supported: ['openid', 'profile', 'email', 'slack_id']
			});
		}

		if (url.pathname === '/oauth/discovery/keys') return json(res, 200, { keys: [jwk] });

		if (url.pathname === '/oauth/authorize') {
			const p = url.searchParams;
			if (p.get('client_id') !== MOCK_CLIENT_ID || p.get('response_type') !== 'code') {
				return json(res, 400, { error: 'invalid_request' });
			}
			if (p.get('deny') === '1') {
				const back = new URL(p.get('redirect_uri'));
				back.searchParams.set('error', 'access_denied');
				if (p.get('state')) back.searchParams.set('state', p.get('state'));
				res.writeHead(302, { location: back.toString() });
				return res.end();
			}
			const email = p.get('login_as');
			if (email) {
				res.writeHead(302, { location: issueCode(p, email.toLowerCase()) });
				return res.end();
			}
			const escapeHtml = (value) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
			const hidden = [...p]
				.map(([k, v]) => `<input type="hidden" name="${escapeHtml(k)}" value="${escapeHtml(v)}">`)
				.join('');
			res.writeHead(200, { 'content-type': 'text/html' });
			return res.end(`<!doctype html><title>Mock Hack Club Auth</title><h1>Mock Hack Club Auth</h1>
<form method="get" action="/oauth/authorize">${hidden}<label>Log in as <input name="login_as" type="email" required></label> <label>Slack ID <input name="slack_id" placeholder="optional"></label> <button>Log in</button></form>
<p><a href="/oauth/authorize?${escapeHtml(p.toString())}&amp;deny=1">Cancel</a></p>`);
		}

		if (url.pathname === '/oauth/token' && req.method === 'POST') {
			const body = await readBody(req);
			let id = body.get('client_id');
			let secret = body.get('client_secret');
			const basic = req.headers.authorization?.match(/^Basic (.+)$/);
			if (basic) {
				[id, secret] = Buffer.from(basic[1], 'base64').toString().split(':').map(decodeURIComponent);
			}
			if (id !== MOCK_CLIENT_ID || secret !== MOCK_CLIENT_SECRET) {
				return json(res, 401, { error: 'invalid_client' });
			}

			const grant = codes.get(body.get('code'));
			codes.delete(body.get('code'));
			if (!grant || grant.expires < Date.now()) return json(res, 400, { error: 'invalid_grant' });
			if (body.get('redirect_uri') !== grant.redirectUri) {
				return json(res, 400, { error: 'invalid_grant', error_description: 'redirect_uri mismatch' });
			}
			if (grant.challenge) {
				const computed = createHash('sha256')
					.update(body.get('code_verifier') ?? '')
					.digest('base64url');
				if (computed !== grant.challenge) {
					return json(res, 400, { error: 'invalid_grant', error_description: 'PKCE mismatch' });
				}
			}

			const idToken = await new SignJWT({
				email: grant.email,
				email_verified: true,
				slack_id: grant.slackId,
				given_name: grant.givenName,
				nonce: grant.nonce ?? undefined
			})
				.setProtectedHeader({ alg: 'RS256', kid: 'mock' })
				.setIssuer(issuer)
				.setSubject(grant.sub)
				.setAudience(MOCK_CLIENT_ID)
				.setIssuedAt()
				.setExpirationTime('1h')
				.sign(privateKey);
			return json(res, 200, {
				access_token: randomBytes(16).toString('hex'),
				token_type: 'Bearer',
				expires_in: 3600,
				id_token: idToken,
				scope: 'openid email profile'
			});
		}

		json(res, 404, { error: 'not_found' });
	});

	await new Promise((resolve) => server.listen(port, resolve));
	return {
		issuer,
		close: () =>
			new Promise((resolve) => {
				server.close(resolve);
				server.closeAllConnections(); // idle keep-alive connections would hold close() open
			})
	};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const { issuer } = await startMockHca({ port: Number(process.env.MOCK_HCA_PORT ?? 4400) });
	console.log(`mock Hack Club Auth on ${issuer} (client ${MOCK_CLIENT_ID}, secret ${MOCK_CLIENT_SECRET})`);
}
