<script lang="ts">
	// "What will you explore?": the last call to sign up, on the sky between the questions and the footer (from the
	// design's long frame: the questions' magenta ends at y 12893, this section's 0; the footer's blue starts at 1104).
	import './below.css';
	import './explore.css';
	import type { Attribution } from '#lib/attribution.ts';
	import { Program } from '#lib/program.ts';
	import { floatingWord } from '#lib/floating-word.ts';
	import EmailSignup from './EmailSignup.svelte';

	type Props = {
		emailMaxLength: number;
		attribution: Attribution;
		email: string | null;
		/** The email boxes' result (shared with the others: done on one shows on all). */
		rsvp: { done: boolean; error: string | null };
	};
	let { emailMaxLength, attribution, email, rsvp }: Props = $props();
	const LETTERS = [...'explore'];
</script>

<section id="what-will-you-explore" class="below-section explore" aria-labelledby="explore-heading" style:--h="1104">
	<div class="below-frame">
		<h2 id="explore-heading" class="explore-heading">
			<span class="at" style:--x="539" style:--y="264.3" style:--width="502">What will you</span>
			<!-- Each letter placed and tilted (explore.css); floating-word.ts makes them float, like "exploring!" above. No
			     whitespace between the spans. -->
			<!-- prettier-ignore -->
			<span class="explore-word floating-word" {@attach floatingWord()}>{#each LETTERS as letter, i (i)}<span>{letter}</span>{/each}</span><span
				class="at explore-q"
				style:--x="1355"
				style:--y="264.3"
				style:--width="40"
			>
				?
			</span>
		</h2>
		<div class="below-dashes explore-underline" style:--y="345.3" style:--color="var(--sky-blue)"></div>
		<div class="at below-copy explore-copy" style:--x="425" style:--y="396.3" style:--width="1070">
			<p>
				Explain why bread goes stale, or why Saturn has rings, or why your lunch line is so long. We don&rsquo;t judge.
			</p>
			<p>Sign up to get notified when we launch on <strong>December 7</strong>.</p>
		</div>
		<EmailSignup
			id="explore-email"
			label={'I\u2019m in!'}
			describedBy="explore-fine"
			{emailMaxLength}
			{attribution}
			{email}
			{rsvp}
			class="at explore-form"
			style="--x: 585; --y: 607.3; --width: 750"
		/>
		<p
			class="at below-small explore-fine"
			id="explore-fine"
			style:--x="0"
			style:--y="727.3"
			style:--width="1920"
			aria-live="polite"
		>
			{rsvp.error ?? 'For all teens aged 13–18, worldwide.'}
		</p>
		{#if Program.TEACHER_GUIDE}
			<p class="at below-small explore-teacher" style:--x="0" style:--y="763.3" style:--width="1920">
				<a href={Program.TEACHER_GUIDE} target="_blank" rel="noopener">Teacher? See our edu resources &rarr;</a>
			</p>
		{/if}
	</div>
	<div class="below-dashes below-dashes--bottom" style:--y="1079" style:--color="var(--blue)"></div>
</section>
