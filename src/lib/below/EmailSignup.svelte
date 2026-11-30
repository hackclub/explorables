<script lang="ts">
	// An email sign-up below the fold (styled by signup.css; the section places it and picks its colors through
	// `class` and `style`). Signs up exactly like the RSVP at the top (the landing page's rsvp action): just the email,
	// ref/utm along. Done, the field and button become one box (the button's color) that says so; the section shows any
	// problem in its fine print (describedBy).
	import './signup.css';
	import { enhance } from '$app/forms';
	import type { Attribution } from '#lib/attribution.ts';
	import { buttonSound, SITE_KEYBOARD, SOUNDS, typingSound } from '#lib/sounds.ts';

	type Props = {
		/** The field's id (for its label). */
		id: string;
		/** The button's words until it's done. */
		label: string;
		/** The id of the fine print under it, where a problem shows. */
		describedBy: string;
		emailMaxLength: number;
		attribution: Attribution;
		email: string | null;
		/** The email boxes' result (shared by all of them: done on one shows on all). */
		rsvp: { done: boolean; error: string | null };
		class?: string;
		style?: string;
	};
	let { id, label, describedBy, emailMaxLength, attribution, email, rsvp, class: className, style }: Props = $props();
</script>

<form method="post" action="?/rsvp" class={['signup-form', className]} {style} use:enhance>
	{#if rsvp.done}
		<p class="signup-form-done" role="status">You&rsquo;re in!</p>
	{:else}
		<label for={id} class="visually-hidden">Email</label>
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
		{#each Object.entries(attribution) as [key, value] (key)}<input type="hidden" name={key} {value} />{/each}
		<button type="submit" {@attach buttonSound(SOUNDS.ps5Dull)}>{label}</button>
	{/if}
</form>
