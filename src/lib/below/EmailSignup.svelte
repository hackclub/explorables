<script lang="ts">
	import './signup.css';
	import { enhance } from '$app/forms';
	import type { Attribution } from '#lib/attribution.ts';
	import { buttonSound, SITE_KEYBOARD, SOUNDS, typingSound } from '#lib/sounds.ts';

	type Props = {
		id: string;
		/** submit button text */
		label: string;
		describedBy: string;
		emailMaxLength: number;
		attribution: Attribution;
		email: string | null;
		rsvp: { done: boolean; error: string | null };
		class?: string;
		style?: string;
	};
	let { id, label, describedBy, emailMaxLength, attribution, email, rsvp, class: className, style }: Props = $props();
</script>

<form method="post" action="?/rsvp" class={['signup-form', className]} {style} use:enhance>
	{#if rsvp.done}
		<p class="signup-form-done" role="status">You're in!</p>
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
