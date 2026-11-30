<script lang="ts">
	// The landing page's footer, on blue (from the design's long frame: its top, y 13997, is this one's 0): the logo
	// and partners, Hack Club's links, and a word about Hack Club; under that, in small print, the links every Hack Club
	// "you ship, we ship" site needs, and this site's source (Program.FOOTER_LINKS, less Hack Club, which is up in the
	// columns). Other pages keep the plain footer (+layout.svelte).
	import './below.css';
	import './footer.css';
	import logo from '#lib/assets/images/landing/logo-footer.svg';
	import PartnerLogos from '#lib/components/PartnerLogos.svelte';
	import { Program } from '#lib/program.ts';

	const LINKS = [
		['Hack Club', 'https://hackclub.com'],
		['Slack', 'https://hackclub.com/slack'],
		['Hackathons', 'https://hackathons.hackclub.com'],
		['Clubs', 'https://hackclub.com/clubs']
	];
	const SMALL_PRINT = Program.FOOTER_LINKS.filter(([label]) => label !== 'Hack Club');
	// The word about Hack Club: its links, in order.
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

<footer class="footer">
	<div class="footer-inner">
		<div class="footer-side">
			<div class="footer-lockup">
				<img src={logo} alt={Program.NAME} width="486" height="149" class="footer-logo" loading="lazy" />
				<div class="footer-partners">
					<p>in partnership with</p>
					<PartnerLogos inverted />
				</div>
			</div>
			<nav aria-label="Hack Club">
				<ul class="footer-links">
					{#each LINKS as [label, href] (href)}
						<li><a {href} target="_blank" rel="noopener">{label}</a></li>
					{/each}
				</ul>
			</nav>
		</div>
		<div class="footer-about">
			<p>
				<a href="https://hackclub.com" target="_blank" rel="noopener">Hack Club</a> is a 501(c)(3) nonprofit and network
				of 100k+ technical high schoolers. We believe you learn best by building, so we&rsquo;re creating community and
				providing grants so you can make awesome projects. In the past few years, we&rsquo;ve sent
				<a href={ABOUT.trail} target="_blank" rel="noopener">30 teen hackers hiking the Pacific Crest Trail</a>,
				<a href={ABOUT.worst} target="_blank" rel="noopener">hosted a hackathon for the worst ideas</a>, and ran the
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
				Made with <span class="footer-heart" role="img" aria-label="love">&#9829;&#xFE0E;</span> by teenagers, for
				teenagers at <a href="https://hackclub.com" target="_blank" rel="noopener">Hack Club</a>
			</p>
			<ul class="footer-small-print">
				{#each SMALL_PRINT as [label, href] (href)}
					<li><a {href} target="_blank" rel="noopener">{label}</a></li>
				{/each}
			</ul>
		</div>
	</div>
</footer>
