<script lang="ts">
	import ArrowIcon from '#lib/components/ArrowIcon.svelte';
	import './below.css';
	import './explore.css';
	import { page } from '$app/state';
	import { Program } from '#lib/program.ts';
	import { floatingWord } from '#lib/floating-word.ts';
	import type { ComponentProps } from 'svelte';
	import EmailSignup from './EmailSignup.svelte';

	type Props = Pick<ComponentProps<typeof EmailSignup>, 'emailMaxLength' | 'attribution' | 'email' | 'rsvp'>;
	let { emailMaxLength, attribution, email, rsvp }: Props = $props();
	const LETTERS = [...'explore'];
	// the stacked teen and teacher buttons push everything below down a button
	const drop = $derived(page.data.platform ? 98 : 0);
</script>

<section
	id="what-will-you-explore"
	class="below-section below-explore"
	aria-labelledby="explore-heading"
	style:--h={1104 + drop}
>
	<div class="below-frame">
		<h2 id="explore-heading" class="below-explore-heading">
			<span class="at" style:--x="539" style:--y="264.3" style:--width="502">What will you</span>
			<!-- no whitespace between the letter spans -->
			<!-- prettier-ignore -->
			<span class="below-explore-word floating-word" {@attach floatingWord()}>{#each LETTERS as letter, i (i)}<span>{letter}</span>{/each}</span><span
				class="at below-explore-q"
				style:--x="1355"
				style:--y="264.3"
				style:--width="40"
			>
				?
			</span>
		</h2>
		<div class="below-dashes below-explore-underline" style:--y="345.3" style:--color="var(--sky-blue)"></div>
		<div class="at below-copy below-explore-copy" style:--x="425" style:--y="396.3" style:--width="1070">
			<p>Explain why bread goes stale, or why Saturn has rings, or why your lunch line is so long. We don't judge.</p>
			{#if page.data.platform}
				<p>Make one and earn prizes, starting now.</p>
			{:else}
				<p>Sign up to get notified when we launch on <strong>December 7</strong>.</p>
			{/if}
		</div>
		<EmailSignup
			id="explore-email"
			label="I'm in!"
			teacherHref={Program.EDUCATOR_GUIDE}
			describedBy="explore-fine"
			{emailMaxLength}
			{attribution}
			{email}
			{rsvp}
			class="at below-explore-form"
			style="--x: 585; --y: 607.3; --width: 750"
		/>
		<p
			class="at below-small below-explore-fine"
			id="explore-fine"
			style:--x="0"
			style:--y={727.3 + drop}
			style:--width="1920"
			aria-live="polite"
		>
			{rsvp.error ?? 'For all teens aged 13-18, worldwide.'}
		</p>
		<p class="at below-small below-explore-teacher" style:--x="0" style:--y={763.3 + drop} style:--width="1920">
			{#if page.data.platform}
				<a href="/explore">Just looking? Browse explorables <ArrowIcon /></a>
			{:else}
				<a href={Program.EDUCATOR_GUIDE}>Teacher? See our edu resources <ArrowIcon /></a>
			{/if}
		</p>
	</div>
	<div class="below-dashes below-dashes--bottom" style:--y={1079 + drop} style:--color="var(--blue)"></div>
</section>
