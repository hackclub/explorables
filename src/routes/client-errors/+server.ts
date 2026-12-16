import type { RequestHandler } from './$types';

const line = (value: unknown, max: number) =>
	typeof value === 'string' ? value.replace(/\s+/g, ' ').slice(0, max) : '';

// nobody reads a visitor's console, so the browser sends what broke here and it lands in the server logs
export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json().catch(() => null);
	const message = line(body?.message, 500);
	if (message) {
		const stack = typeof body?.stack === 'string' ? `\n${body.stack.slice(0, 2000)}` : '';
		console.error(`browser error in ${line(body?.where, 60)} at ${line(body?.path, 200)}: ${message}${stack}`);
	}
	return new Response(null, { status: 204 });
};
