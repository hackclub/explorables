import type { Attachment } from 'svelte/attachments';

const WIDTH = 1200;
const HEIGHT = 800;

// crops the picked image to the cards' 3:2 and swaps in a smaller webp before upload
export function shrinkThumbnail(onPreview: (url: string | null) => void): Attachment<HTMLInputElement> {
	return (input) => {
		let preview: string | null = null;
		const show = (file: Blob | null) => {
			if (preview) URL.revokeObjectURL(preview);
			preview = file ? URL.createObjectURL(file) : null;
			onPreview(preview);
		};
		const change = async () => {
			const file = input.files?.[0];
			if (!file?.type.startsWith('image/')) return show(null);
			try {
				const bitmap = await createImageBitmap(file);
				const scale = Math.max(WIDTH / bitmap.width, HEIGHT / bitmap.height);
				const [w, h] = [WIDTH / scale, HEIGHT / scale];
				const canvas = new OffscreenCanvas(WIDTH, HEIGHT);
				canvas
					.getContext('2d')
					?.drawImage(bitmap, (bitmap.width - w) / 2, (bitmap.height - h) / 2, w, h, 0, 0, WIDTH, HEIGHT);
				const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.85 });
				if (!input.isConnected || input.files?.[0] !== file) return;
				if (blob.type !== 'image/webp') return show(file);
				const files = new DataTransfer();
				files.items.add(new File([blob], 'thumbnail.webp', { type: 'image/webp' }));
				input.files = files.files;
				show(blob);
			} catch {
				if (input.isConnected && input.files?.[0] === file) show(file);
			}
		};
		input.addEventListener('change', change);
		return () => {
			input.removeEventListener('change', change);
			if (preview) show(null);
		};
	};
}
