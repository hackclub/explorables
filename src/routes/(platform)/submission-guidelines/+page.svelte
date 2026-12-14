<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import Dashes from '#lib/platform/Dashes.svelte';
	import PageHero from '#lib/platform/PageHero.svelte';

	/** lines are html */
	const FIELDS = [
		['Title', ['The name of your explorable.']],
		[
			'Play link',
			[
				'The live link to your explorable. Anyone should be able to open it, with no login.',
				'Most people use GitHub Pages or Vercel.'
			]
		],
		[
			'Source link',
			[
				'A link to your public, open source repo, usually on GitHub.',
				'See <a href="#code">Your code</a> for what it needs.'
			]
		],
		['Description', ['A sentence or two on what your explorable is about.']],
		['Thumbnail', ['A screenshot of your explorable. A still image, not a video or a GIF.']]
	] as const;
</script>

<Head title="Submission guidelines" />

<PageHero title="Submission guidelines" color="var(--green)">
	<p class="lede">Who can take part, and what your explorable needs before you ship it.</p>
</PageHero>

<article class="guidelines">
	<section aria-labelledby="eligibility">
		<h2 id="eligibility">Eligibility</h2>
		<p>To submit explorables and receive prizes, you must:</p>
		<ul>
			<li>Be 13 to 18 years old (inclusive).</li>
			<li>Build your explorable by yourself, or with a team of up to 3 students.</li>
			<li>Make it outside of homework. Class projects or anything for a grade are not eligible.</li>
			<li>
				Make it for this challenge in Hack Club. Projects made for outside hackathons, challenges, and other Hack Club
				programs cannot be submitted here.
			</li>
			<li>Not be banned from participating in Hack Club programs.</li>
		</ul>
		<p>
			Students from anywhere in the world can participate. Because of sanctions, we can't send prizes to a few
			countries, but you are still welcome to build and ship with us.
		</p>
	</section>

	<Dashes color="var(--light-blue)" />

	<section aria-labelledby="explorable">
		<h2 id="explorable">Building your explorable</h2>
		<p>Your explorable must:</p>
		<ul>
			<li>
				Run in a web browser, on a laptop, with nothing to install, download, or log in to. You may use any framework.
				Block coding tools like Scratch are not allowed. Notebooks like Colab or Jupyter are not allowed.
			</li>
			<li>
				Be available on the internet with a public link that will stay up. Videos, screenshots, localhost links and
				Google Drive links do not count as shipped.
			</li>
			<li>
				Be interactive. Your explorable should allow the reader to drag, click buttons, or try things, and explore what
				happens.
			</li>
			<li>
				Have about 5 minutes of engaging content for each person on your team. (Solo: 5 minutes; team of two: 10
				minutes; team of three: 15 minutes.)
			</li>
			<li>Work as your description says.</li>
			<li>Be created after 7 Dec, 2026, or be a significant update to a project that was created before.</li>
			<li>
				Be hosted somewhere that loads quickly, like GitHub Pages, Vercel, or Netlify. Hosts that take a long time to
				wake up, like Render or Streamlit, are not accepted.
			</li>
		</ul>
		<p>
			You can submit as many explorables as you like. If accepted, each explorable will earn you at least one token
			(possibly more if it is exceptionally well-made).
		</p>
	</section>

	<Dashes color="var(--light-blue)" />

	<section aria-labelledby="code">
		<h2 id="code">Your code</h2>
		<p>Your explorable must be open source. Your repository must:</p>
		<ul>
			<li>Be public, so anyone can read it without logging in. GitHub, GitLab and Codeberg all work.</li>
			<li>Include all the code for your explorable.</li>
			<li>
				Have a README that says what your explorable is, what you built it with, and how to run it. Credit any code,
				libraries or assets you didn't make.
			</li>
		</ul>
		<p>
			A license isn't required, but we recommend one. An open source license like
			<a href="https://choosealicense.com/licenses/mit/" target="_blank" rel="noopener">MIT</a> lets others learn from and
			build on your work.
		</p>
	</section>

	<Dashes color="var(--light-blue)" />

	<section aria-labelledby="original">
		<h2 id="original">Originality and AI</h2>
		<p>
			Your explorable should be your own idea and your own work. You may use AI to help you write code, but you should
			understand how all of it works. These projects are not eligible:
		</p>
		<ul>
			<li>
				Explorables generated from very few prompts using generative AI, without testing, changes, and learning from
				you.
			</li>
			<li>Explorables that are too generic or shallow. Go deep into something you are curious about!</li>
			<li>AI-generated images, art, or audio.</li>
			<li>
				Explorables that simply follow tutorials without changes, or code entirely copied from someone else. You may
				build on the <a href="/tutorial">tutorial</a>, but make it something new and unique to yourself.
			</li>
			<li>Explorables that are very similar to each other cannot earn tokens twice.</li>
			<li>
				Explorables with very little to do, like a single slider or short quiz. Your explorable should have about 5
				minutes per person of engaging content.
			</li>
			<li>Topics that are not appropriate for a teen audience.</li>
		</ul>
		<p>
			Submissions that try to mislead reviewers will be rejected and cannot be resubmitted. You may also have previous
			prizes revoked or be banned from Hack Club.
		</p>
	</section>

	<Dashes color="var(--light-blue)" />

	<section aria-labelledby="fields">
		<h2 id="fields">Submitting</h2>
		<p>When you ship, you'll be asked for:</p>
		<table class="guidelines-fields">
			<thead>
				<tr><th scope="col">Field</th><th scope="col">What it needs</th></tr>
			</thead>
			<tbody>
				{#each FIELDS as [field, lines] (field)}
					<tr>
						<th scope="row">{field}</th>
						<td>
							{#each lines as line, i (i)}<p>{@html line}</p>{/each}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<p>
			If you're not sure whether your idea fits, email us at
			<a href="mailto:explorables@hackclub.com">explorables@hackclub.com</a> before you start.
		</p>
	</section>
</article>

<style>
	.lede {
		margin-top: clamp(2rem, 4vw, 3.5rem);
	}
	/* same column and type as the tutorial */
	.guidelines {
		display: grid;
		gap: clamp(3rem, 6vw, 5rem);
		padding: clamp(3rem, 6vw, 5rem) 0;
		font-size: clamp(1.125rem, 1.7vw, 1.5rem);
		line-height: 1.5;
	}
	section {
		display: grid;
		gap: 1.1rem;
		width: min(44rem, 100% - 2rem);
		margin-inline: auto;
	}
	h2 {
		scroll-margin-top: 1.5rem;
		margin: 0 0 0.75rem;
		font-size: clamp(2rem, 4vw, 2.75rem);
		line-height: 1.1;
	}
	p {
		margin: 0;
	}
	ul {
		display: grid;
		gap: 0.5rem;
		margin: 0;
		padding-left: 1.5em;
	}
	.guidelines-fields {
		margin-block: 0.5rem;
		font-size: 1.125rem;
	}
	/* separate borders, so the rounded frame matches the FAQ boxes */
	.guidelines-fields {
		width: 100%;
		border: 2px solid var(--ink);
		border-radius: var(--radius);
		border-collapse: separate;
		border-spacing: 0;
		overflow: hidden;
	}
	.guidelines-fields th,
	.guidelines-fields td {
		padding: 0.9rem 1.25rem;
		border: 0;
		text-align: left;
		vertical-align: top;
	}
	.guidelines-fields thead th {
		background: var(--light-blue);
	}
	.guidelines-fields tbody :is(th, td) {
		border-top: 2px solid var(--light-blue);
	}
	/* as narrow as the longest field name */
	.guidelines-fields tbody th {
		width: 1%;
		white-space: nowrap;
	}
	.guidelines-fields td p + p {
		margin-top: 0.25rem;
	}
	@media (max-width: 40rem) {
		.guidelines-fields th,
		.guidelines-fields td {
			padding: 0.75rem 0.875rem;
		}
	}
</style>
