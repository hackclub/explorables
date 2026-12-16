import { sourceStats } from '#lib/server/stats.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({ stats: await sourceStats('CodeAI') });
