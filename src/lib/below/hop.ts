import type { Attachment } from 'svelte/attachments';

/** A little hop for a stick figure that's clicked: up and back down, quick off the ground and falling back as if by
 * gravity. A hop already underway carries on. Reduced motion: none. */
export function hop(el: Element) {
	if (!(el instanceof HTMLElement || el instanceof SVGElement) || el.dataset.hopping) return;
	if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	el.dataset.hopping = 'true';
	const height = el.getBoundingClientRect().height * 0.28;
	const flight = el.animate(
		[
			{ translate: '0 0', easing: 'cubic-bezier(0.2, 0.6, 0.35, 1)' },
			{ translate: `0 ${-height}px`, offset: 0.45, easing: 'cubic-bezier(0.65, 0, 0.8, 0.4)' },
			{ translate: '0 0' }
		],
		{ duration: 480, composite: 'add' }
	);
	flight.onfinish = flight.oncancel = () => delete el.dataset.hopping;
}

/** As an attachment on a crowd: clicking any of its pictures makes that one hop. (A bit of fun for the mouse, so the
 * pictures stay decorative.) */
export const hopOnClick: Attachment<HTMLElement> = (crowd) => {
	const onClick = (event: MouseEvent) => {
		const person = event.target instanceof Element ? event.target.closest('img') : null;
		if (person && crowd.contains(person)) hop(person);
	};
	crowd.addEventListener('click', onClick);
	return () => crowd.removeEventListener('click', onClick);
};
