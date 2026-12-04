import type { Attachment } from 'svelte/attachments';

const WIDTH = 1200;
const HEIGHT = 800;

// crops the picked image to the cards' 3:2 and swaps in a smaller webp before upload
export function shrinkThumbnail(onPreview: (url: string | null) => void): Attachment<HTMLInputElement> {
	return (input) => {
		const change = async () => {
			const file = input.files?.[0];
			if (!file?.type.startsWith('image/')) return onPreview(null);
			try {
				const bitmap = await createImageBitmap(file);
				const scale = Math.max(WIDTH / bitmap.width, HEIGHT / bitmap.height);
				const [w, h] = [WIDTH / scale, HEIGHT / scale];
				const canvas = new OffscreenCanvas(WIDTH, HEIGHT);
				canvas
					.getContext('2d')
					?.drawImage(bitmap, (bitmap.width - w) / 2, (bitmap.height - h) / 2, w, h, 0, 0, WIDTH, HEIGHT);
				const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.85 });
				if (blob.type !== 'image/webp') return onPreview(URL.createObjectURL(file));
				const files = new DataTransfer();
				files.items.add(new File([blob], 'thumbnail.webp', { type: 'image/webp' }));
				input.files = files.files;
				onPreview(URL.createObjectURL(blob));
			} catch {
				onPreview(URL.createObjectURL(file));
			}
		};
		input.addEventListener('change', change);
		return () => input.removeEventListener('change', change);
	};
}
