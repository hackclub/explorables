import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { AwsClient } from 'aws4fetch';
import { R2_ACCESS_KEY_ID, R2_ACCOUNT_ID, R2_BUCKET, R2_PUBLIC_URL, R2_SECRET_ACCESS_KEY } from '$app/env/private';

const LOCAL_DIR = '.uploads';

const r2 =
	R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_BUCKET && R2_PUBLIC_URL
		? {
				client: new AwsClient({ accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY, service: 's3' }),
				endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET}`,
				publicUrl: R2_PUBLIC_URL
			}
		: null;

export const IMAGE_TYPES = {
	'image/webp': 'webp',
	'image/png': 'png',
	'image/jpeg': 'jpg',
	'image/gif': 'gif'
} as const;
export type ImageType = keyof typeof IMAGE_TYPES;

// trusts the file's bytes, not the browser's content-type
export function sniffImage(bytes: Uint8Array): ImageType | null {
	const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
	if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
	if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png';
	if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
	if (ascii(0, 4) === 'GIF8') return 'image/gif';
	return null;
}

export async function putObject(key: string, bytes: Uint8Array<ArrayBuffer>, type: string): Promise<void> {
	if (r2) {
		const response = await r2.client.fetch(`${r2.endpoint}/${key}`, {
			method: 'PUT',
			body: bytes,
			headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable' }
		});
		if (!response.ok) throw new Error(`R2 upload failed: ${response.status} ${await response.text()}`);
		return;
	}
	const path = join(LOCAL_DIR, key);
	await mkdir(dirname(path), { recursive: true });
	await writeFile(path, bytes);
}

// one still webp at most 1200px across, uncropped since the theater shows it whole
export async function toThumbnail(bytes: Uint8Array): Promise<Uint8Array<ArrayBuffer> | 'animated' | null> {
	const { default: sharp } = await import('sharp');
	const input = () => sharp(bytes, { limitInputPixels: 64_000_000 });
	try {
		const { format, pages = 1 } = await input().metadata();
		if (format === 'svg') return null;
		if (pages > 1) return 'animated';
		return new Uint8Array(
			await input()
				.rotate()
				.resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
				.webp({ quality: 85 })
				.toBuffer()
		);
	} catch {
		return null;
	}
}

// Slack images take PNG, JPEG or GIF, so a WebP thumbnail gets a JPEG beside it
export const slackImageKey = (key: string) => key.replace(/\.webp$/, '.jpg');

export async function toJpeg(bytes: Uint8Array) {
	const { default: sharp } = await import('sharp');
	return new Uint8Array(
		await sharp(bytes).flatten({ background: '#fff' }).jpeg({ quality: 85, mozjpeg: true }).toBuffer()
	);
}

/** a webp big enough for the profile page's avatar at 2x */
export async function toAvatar(bytes: ArrayBuffer): Promise<ArrayBuffer> {
	const { default: sharp } = await import('sharp');
	const image = await sharp(bytes).resize(288, 288, { withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
	return new Uint8Array(image).buffer;
}

export const objectUrl = (key: string) => (r2 ? `${r2.publicUrl}/${key}` : `/uploads/${key}`);

export async function readLocalObject(key: string): Promise<Uint8Array | null> {
	if (r2 || key.split('/').some((part) => !part || part.startsWith('.'))) return null;
	return readFile(join(LOCAL_DIR, key)).catch(() => null);
}
