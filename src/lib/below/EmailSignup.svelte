<script lang="ts">
	import './signup.css';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import type { Attribution } from '#lib/attribution.ts';
	import { buttonSound, SITE_KEYBOARD, SOUNDS, typingSound } from '#lib/sounds.ts';

	type Props = {
		id: string;
		/** submit button text */
		label: string;
		/** splits the start button into teen and teacher, the teacher one linking here */
		teacherHref?: string;
		describedBy: string;
		emailMaxLength: number;
		attribution: Attribution;
		email: string | null;
		rsvp: { done: boolean; error: string | null };
		class?: string;
		style?: string;
	};
	let {
		id,
		label,
		teacherHref,
		describedBy,
		emailMaxLength,
		attribution,
		email,
		rsvp,
		class: className,
		style
	}: Props = $props();
</script>

{#if page.data.platform}
	<form
		method={page.data.user ? 'get' : 'post'}
		action={page.data.me ? '/explore' : page.data.user ? '/welcome' : '/auth/hackclub'}
		class={['below-signup-form', 'below-signup-form--start', { 'below-signup-form--split': teacherHref }, className]}
		{style}
	>
		{#if !page.data.user}<input type="hidden" name="next" value="/welcome" />{/if}
		<button type="submit" {@attach buttonSound(SOUNDS.ps5Dull)}>{teacherHref ? "I'm a teen!" : label}</button>
		{#if teacherHref}
			<a class="below-signup-form-adult" href={teacherHref} {@attach buttonSound(SOUNDS.ps5Dull)}>I'm a teacher</a>
		{/if}
	</form>
{:else}
	<form method="post" action="?/rsvp" class={['below-signup-form', className]} {style} use:enhance>
		{#if rsvp.done}
			<p class="below-signup-form-done" role="status">You're in!</p>
		{:else}
			<label for={id} class="visually-hidden">Email</label>
			<span class="below-signup-form-input">
				<input
					{@attach typingSound(SITE_KEYBOARD)}
					{id}
					type="email"
					name="email"
					placeholder="you@email.com"
					autocomplete="email"
					required
					maxlength={emailMaxLength}
					value={email ?? ''}
					aria-invalid={rsvp.error ? 'true' : undefined}
					aria-describedby={describedBy}
				/>
			</span>
			{#each Object.entries(attribution) as [key, value] (key)}<input type="hidden" name={key} {value} />{/each}
			<button type="submit" {@attach buttonSound(SOUNDS.ps5Dull)}>{label}</button>
		{/if}
	</form>
{/if}
