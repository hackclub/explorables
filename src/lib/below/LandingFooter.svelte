<script lang="ts">
	import './below.css';
	import './footer.css';
	import logo from '#lib/assets/images/landing/logo-footer.svg';
	import PartnerLogos from '#lib/components/PartnerLogos.svelte';
	import { Program } from '#lib/program.ts';

	let { about }: { about?: boolean } = $props();

	const LINKS = [
		['Hack Club', 'https://hackclub.com'],
		['Slack', 'https://hackclub.com/slack'],
		['Hackathons', 'https://hackathons.hackclub.com'],
		['Clubs', 'https://hackclub.com/clubs']
	];
	const SMALL_PRINT = Program.FOOTER_LINKS.filter(([label]) => label !== 'Hack Club');
	const ABOUT = {
		trail: 'https://www.youtube.com/watch?v=ufMUJ9D1fi8',
		worst: 'https://www.youtube.com/watch?v=8iM1W8kXrQA',
		github: 'https://www.youtube.com/watch?v=kaEFv7e49mo',
		wsj: 'https://www.wsj.com/articles/teen-hackers-try-to-convince-parents-they-are-up-to-good-11569922200',
		cbs: 'https://www.cbsnews.com/sanfrancisco/news/hack-club-hosts-teen-coders-san-francisco/',
		nasa: 'https://www.nasa.gov/learning-resources/space-out-this-summer-with-variety-of-nasa-stem-activities/',
		ces: 'https://www.youtube.com/live/UbfAhFxDomE?si=5DiK1_hGqKrB_r50&t=7033'
	};
</script>

<footer class="below-footer">
	<div class="below-footer-inner">
		<div class="below-footer-side">
			<div class="below-footer-lockup">
				<img src={logo} alt={Program.NAME} width="486" height="149" class="below-footer-logo" loading="lazy" />
				<div class="below-footer-partners">
					<p>in partnership with</p>
					<PartnerLogos inverted lazy />
				</div>
			</div>
			<nav aria-label="Hack Club">
				<ul class="below-footer-links">
					{#each LINKS as [label, href] (href)}
						<li><a {href} target="_blank" rel="noopener">{label}</a></li>
					{/each}
				</ul>
			</nav>
		</div>
		<div class="below-footer-about">
			<p>
				<a href="https://hackclub.com" target="_blank" rel="noopener">Hack Club</a> is a 501(c)(3) nonprofit and network
				of 100k+ technical high schoolers. We believe you learn best by building, so we're creating community and
				providing grants so you can make awesome projects. In the past few years, we've sent
				<a href={ABOUT.trail} target="_blank" rel="noopener">30 teen hackers hiking the Pacific Crest Trail</a>,
				<a href={ABOUT.worst} target="_blank" rel="noopener">hosted a hackathon for the worst ideas</a>, and run the
				<a href={ABOUT.github} target="_blank" rel="noopener">largest hardware hackathon at GitHub HQ</a>.
			</p>
			<p>
				Read about <a href="https://hackclub.com" target="_blank" rel="noopener">Hack Club</a> in
				<a href={ABOUT.wsj} target="_blank" rel="noopener">The Wall Street Journal</a>,
				<a href={ABOUT.cbs} target="_blank" rel="noopener">CBS News</a>, and
				<a href={ABOUT.nasa} target="_blank" rel="noopener">NASA.gov</a>, or watch us
				<a href={ABOUT.ces} target="_blank" rel="noopener">on stage with AMD CEO Lisa Su at CES</a>.
			</p>
			<p>
				Made with <span class="below-footer-heart" role="img" aria-label="love">&#9829;&#xFE0E;</span> by teenagers, for
				teenagers at <a href="https://hackclub.com" target="_blank" rel="noopener">Hack Club</a>
			</p>
			<ul class="below-footer-small-print">
				{#if about}<li><a href="/about">About the challenge</a></li>{/if}
				{#each SMALL_PRINT as [label, href] (href)}
					<li><a {href} target="_blank" rel="noopener">{label}</a></li>
				{/each}
			</ul>
		</div>
	</div>
</footer>
