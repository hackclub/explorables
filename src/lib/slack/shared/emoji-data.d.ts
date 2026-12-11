// emoji.json as trimmed by the slim-emoji plugin in vite.config.ts
declare module 'emoji-datasource/emoji.json?slim' {
	export interface SlimEmoji {
		unified: string;
		short_names: string[];
		short_name: string;
		sort_order: number;
		category: string;
		has_img_apple: boolean;
		skin_variations?: Record<string, { unified: string }>;
	}
	const emoji: SlimEmoji[];
	export default emoji;
}
