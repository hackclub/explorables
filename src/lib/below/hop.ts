import type { Attachment } from 'svelte/attachments';
import { prefersReducedMotion } from 'svelte/motion';

export const hopOnClick: Attachment<HTMLElement> = (crowd) => {
	const onClick = (event: MouseEvent) => {
		const person = event.target instanceof Element ? event.target.closest('img') : null;
		if (!person || !crowd.contains(person) || person.dataset.hopping || prefersReducedMotion.current) return;
		person.dataset.hopping = 'true';
		const height = person.getBoundingClientRect().height * 0.28;
		const flight = person.animate(
			[
				{ translate: '0 0', easing: 'cubic-bezier(0.2, 0.6, 0.35, 1)' },
				{ translate: `0 ${-height}px`, offset: 0.45, easing: 'cubic-bezier(0.65, 0, 0.8, 0.4)' },
				{ translate: '0 0' }
			],
			{ duration: 480, composite: 'add' }
		);
		flight.onfinish = flight.oncancel = () => delete person.dataset.hopping;
	};
	crowd.addEventListener('click', onClick);
	return () => crowd.removeEventListener('click', onClick);
};
