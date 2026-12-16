import { randomBytes, randomInt } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { AwsClient } from 'aws4fetch';
import postgres from 'postgres';
import sharp from 'sharp';

const { DATABASE_URL, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
if (!DATABASE_URL) {
	console.error('examples: DATABASE_URL is not set');
	process.exit(1);
}

const r2 =
	R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_BUCKET
		? new AwsClient({ accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY, service: 's3' })
		: null;

async function putObject(key, bytes, type) {
	if (!r2) {
		const path = join('.uploads', key);
		await mkdir(dirname(path), { recursive: true });
		return writeFile(path, bytes);
	}
	const response = await r2.fetch(`https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET}/${key}`, {
		method: 'PUT',
		body: bytes,
		headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable' }
	});
	if (!response.ok) throw new Error(`R2 upload failed: ${response.status} ${await response.text()}`);
}

// same alphabet as src/lib/server/public-id.ts
const ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';
const publicId = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

const dir = new URL('examples/', import.meta.url);
const examples = JSON.parse(await readFile(new URL('examples.json', dir), 'utf8'));
const sql = postgres(DATABASE_URL, { max: 1, onnotice: () => {} });

try {
	for (const [i, example] of examples.entries()) {
		const [existing] = await sql`select 1 from projects where play_url = ${example.playUrl} and example_by is not null`;
		if (existing) {
			console.log(`examples: skipped ${example.title}`);
			continue;
		}
		const id = publicId();
		const key = `thumbnails/${id}-${randomBytes(6).toString('hex')}.webp`;
		const image = await readFile(new URL(`${example.slug}.webp`, dir));
		await putObject(key, image, 'image/webp');
		// same as slackImageKey and toJpeg in src/lib/server/storage.ts
		const jpeg = await sharp(image).flatten({ background: '#fff' }).jpeg({ quality: 85, mozjpeg: true }).toBuffer();
		await putObject(key.replace(/\.webp$/, '.jpg'), jpeg, 'image/jpeg');
		// a minute apart so they keep the list's order
		const approvedAt = new Date(Date.now() - i * 60_000);
		await sql`
			insert into projects (public_id, title, description, play_url, thumbnail_key, embed, tags, example_by, approved_at, featured_at)
			values (${id}, ${example.title}, ${example.description}, ${example.playUrl}, ${key},
				${example.embed ?? true}, ${example.tags}, ${example.by}, ${approvedAt}, ${example.featured ? approvedAt : null})`;
		console.log(`examples: added ${example.title} as /projects/${id}`);
	}
} finally {
	await sql.end();
}
