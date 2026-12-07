// the first week after launch, through Dec 14 Eastern
const TRAILBLAZER_BEFORE = new Date('2026-12-15T05:00:00Z');

export const BADGES = {
	trailblazer: { name: 'Trailblazer', description: 'Joined in the first week' }
} as const;
export type Badge = keyof typeof BADGES;

export const badgesFor = (joinedAt: Date): Badge[] => (joinedAt < TRAILBLAZER_BEFORE ? ['trailblazer'] : []);
