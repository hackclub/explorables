import type { Attachment } from 'svelte/attachments';

// shows the picked image (the server re-encodes it)
export function previewThumbnail(onPreview: (url: string | null) => void): Attachment<HTMLInputElement> {
	return (input) => {
		let preview: string | null = null;
		const show = (file: Blob | null) => {
			if (preview) URL.revokeObjectURL(preview);
			preview = file ? URL.createObjectURL(file) : null;
			onPreview(preview);
		};
		const change = () => {
			const file = input.files?.[0];
			show(file?.type.startsWith('image/') ? file : null);
		};
		input.addEventListener('change', change);
		return () => {
			input.removeEventListener('change', change);
			if (preview) show(null);
		};
	};
}
