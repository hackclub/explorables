// the launch post (Dec 14, 5:55pm Eastern) promised 24 hours, so through Dec 15 Eastern
const TRAILBLAZER_BEFORE = new Date('2026-12-16T05:00:00Z');

export const BADGES = {
	trailblazer: { name: 'Trailblazer', description: 'Joined in the first 24 hours' }
} as const;
export type Badge = keyof typeof BADGES;

export const badgesFor = (joinedAt: Date): Badge[] => (joinedAt < TRAILBLAZER_BEFORE ? ['trailblazer'] : []);
