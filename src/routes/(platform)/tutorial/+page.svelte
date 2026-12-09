<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import Dashes from '#lib/platform/Dashes.svelte';
	import PageHero from '#lib/platform/PageHero.svelte';
	import BrowserPreview from '#lib/tutorial/BrowserPreview.svelte';
	import Callout from '#lib/tutorial/Callout.svelte';
	import CodeBlock from '#lib/tutorial/CodeBlock.svelte';
	import {
		BOILERPLATE,
		BOILERPLATE_NOTES,
		BAR_STYLE,
		BAR_STYLE_NOTES,
		BARS,
		BARS_CONST,
		BARS_CONST_NOTES,
		BARS_NOTES,
		BARS_UPDATE,
		BARS_UPDATE_NOTES,
		FINISHED,
		GROWING,
		HEADING,
		PIZZA_CONST,
		PIZZA_SIZE,
		PIZZA_SIZE_NOTES,
		PIZZAS,
		PIZZAS_NOTES,
		READOUT,
		READOUT_NOTES,
		REPLACED_LINE,
		ROUND_LINE,
		ROUND_NOTES,
		ROUNDED,
		SCRIPT,
		SCRIPT_NOTES,
		SLIDER,
		SLIDER_NOTES,
		SQUARE_STYLE,
		SQUARES,
		STYLE_NOTES,
		TWO_LINES,
		WITH_SCRIPT,
		WITH_SLIDER
	} from '#lib/tutorial/pizza.ts';

	// the pizza explorable's four parts, then other questions with the same shape
	const PARTS = [
		['A question', 'Is one 16-inch pizza bigger than two 10-inch pizzas?'],
		['An input', 'A slider for the pizza’s size.'],
		['Some math', 'The area of a circle, π × radius × radius.'],
		['A picture', 'Pizzas and bars that change as you drag, plus a verdict.']
	];
	const IDEAS = [
		{
			question: 'How long would it take to walk to the Moon?',
			input: 'A slider for how fast you walk.',
			math: 'Distance ÷ speed. The Moon is about 384,400 km away.',
			picture: 'A tiny walker on a long line, and a count of the years it takes.'
		},
		{
			question: 'Is packing lunch really cheaper?',
			input: 'The price of a bought lunch, and of a packed one.',
			math: 'Price × the number of school days in a year.',
			picture: 'Two bars, just like the pizza ones.'
		},
		{
			question: 'How much of your life will you spend asleep?',
			input: 'A slider for hours of sleep a night.',
			math: 'Hours ÷ 24, times the years in a life.',
			picture: 'A row of 80 squares, one per year, colored in for sleep.'
		},
		{
			question: 'How big is the Sun next to Earth?',
			input: 'A slider to zoom in and out.',
			math: 'The Sun is about 109 times as wide as Earth.',
			picture: 'Two circles made with border-radius, like your pizzas.'
		},
		{
			question: 'Does saving money early really matter?',
			input: 'The age you start, and how much you save a month.',
			math: 'Add a little interest every year (look up for loops).',
			picture: 'A bar for each year, growing faster and faster.'
		},
		{
			question: 'How many basketballs would fill your classroom?',
			input: 'Number boxes for the room’s length, width and height.',
			math: 'The room’s volume ÷ one ball’s volume.',
			picture: 'A grid of dots, one for every hundred balls.'
		}
	];
</script>

<Head
	title="Build your first explorable"
	description="A beginner tutorial: build a small explorable about pizza with HTML, CSS and JavaScript, then make one about anything you like."
/>

<PageHero title="Build your first explorable!" color="var(--blue)" titleWidth="52.75rem">
	<p class="lede">Learn to build a super simple explorable about pizza. Beginners welcome!</p>
</PageHero>

<article class="tutorial">
	<section aria-labelledby="intro">
		<h2 id="intro"><a class="anchor" href="#intro">0. So, you want to build an explorable?</a></h2>
		<p>You’ve made the right choice!</p>
		<p>
			In this tutorial, we’ll build a really simple explorable about pizza together. It’s a starting point for you to
			learn the basics of web development, and you can then modify it to be about anything you’re interested in!
		</p>
		<p>Our explorable will answer this simple question:</p>
		<p><strong>Is one 16-inch pizza larger than two 10-inch pizzas?</strong></p>
		<p>Make a guess and we’ll find out at the end :) Let’s get started!</p>
		<Callout>
			<strong>This tutorial is for practice!</strong> The explorable that you submit to the Explorables Challenge should be
			about a topic you care about. At the end of the tutorial, we’ll give you some ideas about where to take this next.
		</Callout>
	</section>

	<Dashes color="var(--light-blue)" />

	<section aria-labelledby="setup">
		<h2 id="setup"><a class="anchor" href="#setup">1. Setting up</a></h2>
		<p>
			In order to code, you’ll need a text editor. Feel free to use any that you’re already familiar with; if you don’t
			have one, <a href="https://code.visualstudio.com" target="_blank" rel="noopener">VSCode</a> is one of the most popular
			options.
		</p>
		<p>That’s all you need.</p>
	</section>

	<Dashes color="var(--light-blue)" />

	<section aria-labelledby="webpage">
		<h2 id="webpage"><a class="anchor" href="#webpage">2. Make a webpage!</a></h2>
		<p>By the end of this step, you’ll have a fully working webpage. (We’ll add the interactivity after!)</p>
		<p>
			Make a new file and call it <code>index.html</code>. Put the following boilerplate code in — this is the structure
			that your website will build upon.
		</p>
		<Callout><strong>Click on</strong> the dotted parts of the code to understand what they do!</Callout>
		<CodeBlock file="index.html" code={BOILERPLATE} notes={BOILERPLATE_NOTES} />
		<p>
			Each item in HTML is called a <strong>tag</strong>. Each tag has an opening and a closing; the opening tags like
			<code>&lt;p&gt;</code> and <code>&lt;body&gt;</code> are surrounded by angular brackets, while the closing tags
			like <code>&lt;/p&gt;</code> and <code>&lt;/body&gt;</code> have a <code>/</code> before the name.
		</p>
		<p>Everything we can <em>see</em> on the webpage goes in <code>&lt;body&gt;</code>.</p>
		<p>
			Save it, and double-click the <code>index.html</code> file in your file browser in order to open it as a website. Congratulations
			— that’s your first site!
		</p>
		<BrowserPreview html={BOILERPLATE} caption="How your site should look in the browser." height="9rem" />
	</section>

	<Dashes color="var(--light-blue)" />

	<section aria-labelledby="inputs">
		<h2 id="inputs"><a class="anchor" href="#inputs">3. Add text and inputs!</a></h2>
		<p>
			You might be able to tell that the <code>&lt;p&gt;</code> tag contains the text that’s displayed on the page.
		</p>
		<p>Let’s try displaying other things...</p>
		<div class="replace">
			<CodeBlock file="index.html" code={BOILERPLATE} marked={REPLACED_LINE} />
			<div class="replace-with">
				<p><strong>Replace the <mark class="highlight">highlighted line</mark> with...</strong></p>
				<CodeBlock code={HEADING} />
				<p><strong>Or replace it with two lines instead...</strong></p>
				<CodeBlock code={TWO_LINES} />
			</div>
		</div>
		<p>
			<code>&lt;h1&gt;</code> stands for Heading 1. You can also use <code>&lt;h2&gt;</code>, <code>&lt;h3&gt;</code>
			... all the way until <code>&lt;h6&gt;</code> for headings of different sizes.
		</p>
		<p>
			We’ll now add a slider input so that we can play with different pizza sizes. Add this line
			<strong>somewhere inside <code>&lt;body&gt;</code></strong> (either before or after the texts — up to you!)
		</p>
		<CodeBlock file="index.html" code={SLIDER} notes={SLIDER_NOTES} wide />
		<Callout>
			Note that the input tag <strong>doesn’t have a closing tag</strong>. There’s no need to make a
			<code>&lt;/input&gt;</code> to close it!
		</Callout>
		<p>Save and refresh your browser. There’ll be a slider!</p>
		<p>You can drag it, but nothing will happen yet. We’ll make something happen in the next step.</p>
		<BrowserPreview html={WITH_SLIDER} caption="Observe your beautiful slider." height="10rem" />
		<p>
			Last thing for this step: some text to show the pizza’s size and area. We give each number an
			<code>id</code> so that we can find it with JavaScript later. Add these lines
			<strong>right after your <code>&lt;input&gt;</code> line</strong>:
		</p>
		<CodeBlock file="index.html" code={READOUT} notes={READOUT_NOTES} wide />
	</section>

	<Dashes color="var(--light-blue)" />

	<section aria-labelledby="react">
		<h2 id="react"><a class="anchor" href="#react">4. Make it react!</a></h2>
		<p>
			Right now the numbers never change. To make the page react when the slider moves, we need
			<strong>JavaScript</strong>: the language that makes webpages do things.
		</p>
		<p>
			Add this <strong>right before <code>&lt;/body&gt;</code></strong>, after everything else in the body, so the page
			is ready by the time it runs:
		</p>
		<CodeBlock file="index.html" code={SCRIPT} notes={SCRIPT_NOTES} wide />
		<p>Save and refresh. Drag the slider, and watch the numbers follow it. Try it here too:</p>
		<BrowserPreview html={WITH_SCRIPT} caption="The numbers follow the slider." height="13rem" />
	</section>

	<Dashes color="var(--light-blue)" />

	<section aria-labelledby="draw">
		<h2 id="draw"><a class="anchor" href="#draw">5. Draw the pizzas!</a></h2>
		<p>
			Numbers are nice, but it’s easier to <em>see</em> which is bigger. Let’s put one pizza next to two 10-inch pizzas.
			Add these lines
			<strong>right after the <code>&lt;p&gt;Area: …&lt;/p&gt;</code> line, before <code>&lt;script&gt;</code></strong>:
		</p>
		<CodeBlock file="index.html" code={PIZZAS} notes={PIZZAS_NOTES} />
		<p>
			The boxes are empty, so nothing shows up yet. To give them a size and a color, we need
			<strong>CSS</strong>: the language that decides how webpages look. Add this
			<strong>inside <code>&lt;head&gt;</code>, right after the <code>&lt;/title&gt;</code></strong>:
		</p>
		<CodeBlock file="index.html" code={SQUARE_STYLE} notes={STYLE_NOTES} />
		<BrowserPreview html={SQUARES} caption="Square pizzas. Hmm. (They won’t grow yet.)" height="37rem" />
		<p>
			Every box on a webpage starts out as a rectangle. Pizzas aren’t, so let’s round off the corners. Add this line
			<strong>inside the <code>.pizza</code> rules, right after the <code>border</code> line</strong>:
		</p>
		<CodeBlock file="index.html" code={ROUND_LINE} notes={ROUND_NOTES} />
		<BrowserPreview html={ROUNDED} caption="Much better. Making them grow is next." height="37rem" />
		<p>
			Last thing: the first pizza should follow the slider. In your <code>&lt;script&gt;</code>, add this line
			<strong>right after the <code>const area = …</code> line</strong>:
		</p>
		<CodeBlock file="index.html" code={PIZZA_CONST} />
		<p>
			And these two <strong>
				right after the <code>area.textContent = …</code> line, before the <code>{'});'}</code>
			</strong>:
		</p>
		<CodeBlock file="index.html" code={PIZZA_SIZE} notes={PIZZA_SIZE_NOTES} wide />
		<p>Save and refresh, then drag the slider:</p>
		<BrowserPreview html={GROWING} caption="It grows!" height="43rem" />
	</section>

	<Dashes color="var(--light-blue)" />

	<section aria-labelledby="compare">
		<h2 id="compare"><a class="anchor" href="#compare">6. Compare the areas!</a></h2>
		<p>
			So, is the big pizza larger than the two small ones put together? It’s hard to tell just by dragging the slider.
		</p>
		<p>
			We’re bad at comparing circles, so let’s turn them into bars. Add these lines
			<strong>right after the last pizza <code>&lt;div&gt;</code></strong>.
		</p>
		<CodeBlock file="index.html" code={BARS} notes={BARS_NOTES} wide />
		<p>
			Then give the bars a shape. Add this
			<strong>
				inside <code>&lt;style&gt;</code>, right after the <code>{'}'}</code> that closes the <code>.pizza</code> rules
			</strong>:
		</p>
		<CodeBlock file="index.html" code={BAR_STYLE} notes={BAR_STYLE_NOTES} />
		<p>
			Now the script. Add these <strong>right after the <code>const bigPizza = …</code> line</strong>:
		</p>
		<CodeBlock file="index.html" code={BARS_CONST} notes={BARS_CONST_NOTES} wide />
		<p>
			And these <strong>right after the two <code>bigPizza.style</code> lines, before the <code>{'});'}</code></strong>.
			This is where your page makes a decision:
		</p>
		<CodeBlock file="index.html" code={BARS_UPDATE} notes={BARS_UPDATE_NOTES} wide />
		<p>Save, refresh and drag. Here’s the finished explorable:</p>
		<BrowserPreview html={FINISHED} caption="Your first explorable!" height="54rem" />
		<Callout>
			<strong>Stuck?</strong> Open the whole file below. Compare it with yours line by line, or copy it and start from here.
		</Callout>
		<details class="whole-file">
			<summary>Show the whole file</summary>
			<CodeBlock file="index.html" code={FINISHED} wide />
		</details>
	</section>

	<Dashes color="var(--light-blue)" />

	<section aria-labelledby="answer">
		<h2 id="answer"><a class="anchor" href="#answer">7. So... which is bigger?</a></h2>
		<p>
			Drag your slider to 16. The top bar shoots past the bottom one: one 16-inch pizza is 201 square inches, and two
			10-inch pizzas are only 157.
		</p>
		<p>
			<strong>One 16-inch pizza wins</strong>, by 44 square inches! That’s more than a whole extra 7-inch pizza. Did you
			guess right?
		</p>
		<p>
			Now for the fun part. Find the size where one pizza catches up with two. Drag slowly and watch the verdict flip.
		</p>
		<p>
			It flips between 14 and 15 inches. The exact tipping point is about <strong>14.1 inches</strong>. A pizza only 4
			inches wider than a 10-inch pizza holds as much as two of them, because a pizza’s area grows with the
			<em>square</em> of its size.
		</p>
		<Callout>
			<strong>Challenge:</strong> add <code>step="0.1"</code> to your slider’s <code>&lt;input&gt;</code>, so it moves
			in tenths of an inch. Can you land right on the tipping point?
		</Callout>
		<p>
			That’s what an explorable does: instead of just telling you the answer, it lets you play until the answer makes
			sense.
		</p>
	</section>

	<Dashes color="var(--light-blue)" />

	<section aria-labelledby="next">
		<h2 id="next"><a class="anchor" href="#next">8. Make it your own!</a></h2>
		<p>
			You just built your first explorable! Look closely and it’s made of four parts. Swap out each part, and you’ve got
			a whole new explorable:
		</p>
		<ol class="parts">
			{#each PARTS as [part, pizza] (part)}<li><strong>{part}:</strong> {pizza}</li>{/each}
		</ol>
		<p>
			Here are some questions with the same shape. Most need only what you learned today, and a couple need one new
			trick you can look up:
		</p>
		<ul class="ideas">
			{#each IDEAS as idea (idea.question)}
				<li>
					<h3>{idea.question}</h3>
					<dl>
						<dt>Input</dt>
						<dd>{idea.input}</dd>
						<dt>Math</dt>
						<dd>{idea.math}</dd>
						<dt>Picture</dt>
						<dd>{idea.picture}</dd>
					</dl>
				</li>
			{/each}
		</ul>
		<p>When you start your own:</p>
		<ul>
			<li><strong>Start with a question you keep wondering about</strong>, not with the code.</li>
			<li>
				<strong>Sketch it on paper first.</strong> What would someone drag or type, and what should change when they do?
			</li>
			<li><strong>Get one slider working before adding more.</strong> You can always add to it later.</li>
			<li><strong>Check your math with a calculator</strong>, like we checked 201 and 157.</li>
		</ul>
		<Callout>
			<strong>Remember:</strong> the explorable you submit should be about a question <em>you</em> care about. What’s something
			you’ve always wondered about?
		</Callout>
		<p>Before you ship, check the <a href="/submission-guidelines">submission guidelines</a>.</p>
		<p class="next-actions">
			<a class="button" href="/projects/new">Start your explorable</a>
			<a class="button button--quiet" href="/explore">See what others made</a>
		</p>
	</section>
</article>

<style>
	.lede {
		margin-top: clamp(2rem, 4vw, 3.5rem);
	}
	.tutorial {
		--measure: 68.75rem;
		/* about 60 characters a line, so the writing is easy to follow */
		--prose: 44rem;
		--highlight: rgb(143 197 92 / 55%);
		display: grid;
		gap: clamp(3rem, 6vw, 5rem);
		padding: clamp(3rem, 6vw, 5rem) 0 clamp(3rem, 6vw, 5rem);
		font-size: clamp(1.125rem, 1.7vw, 1.5rem);
		line-height: 1.5;
	}
	section {
		display: grid;
		justify-items: center;
		gap: 1.1rem;
		width: min(var(--measure), 100% - 2rem);
		margin-inline: auto;
	}
	/* writing stays narrow and centered; code, previews and cards break out to the full width */
	section > :global(*) {
		width: min(var(--prose), 100%);
	}
	section > :global(:is(.code-block, .preview)),
	section > :is(.replace, .ideas, .whole-file) {
		width: 100%;
		margin-block: clamp(1.25rem, 2.5vw, 2rem);
	}
	section > :global(.callout) {
		margin-block: 0.75rem;
	}
	h2 {
		scroll-margin-top: 1.5rem;
		margin: 0 0 0.75rem;
		font-size: clamp(2rem, 4vw, 2.75rem);
		font-weight: 700;
		line-height: 1.1;
	}
	p,
	ul {
		margin: 0;
	}
	ul,
	ol {
		display: grid;
		gap: 0.5rem;
		margin: 0;
		padding-left: 1.5em;
	}
	.ideas {
		grid-template-columns: repeat(auto-fill, minmax(min(19rem, 100%), 1fr));
		gap: 1.25rem;
		padding: 0;
		list-style: none;
		font-size: 1.125rem;
	}
	.ideas li {
		padding: 1.25rem 1.5rem 1.5rem;
		border-radius: var(--radius);
		background: var(--light-blue);
	}
	.ideas h3 {
		margin: 0 0 1rem;
		font-size: 1.375rem;
		line-height: 1.2;
	}
	.ideas dl {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.5rem 0.75rem;
		margin: 0;
	}
	.ideas dt {
		color: var(--blue);
		font-weight: 700;
	}
	.ideas dd {
		margin: 0;
	}
	code {
		font-family: var(--font-mono);
		font-size: 0.9em;
	}
	/* each step heading links to itself, so a step can be shared or jumped to */
	.anchor {
		position: relative;
		color: inherit;
		text-decoration: none;
	}
	.anchor::before {
		content: '#';
		position: absolute;
		right: 100%;
		padding-right: 0.3em;
		color: var(--blue);
		opacity: 0;
		transition: opacity 150ms;
	}
	.anchor:is(:hover, :focus-visible)::before {
		opacity: 1;
	}
	a:not(.button, .anchor) {
		color: var(--blue);
		text-underline-offset: 0.15em;
	}
	.replace {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1.75rem;
		align-items: center;
	}
	.replace-with {
		display: grid;
		gap: 1rem;
	}
	.highlight {
		padding: 0 0.15em;
		border-radius: 0.2rem;
		background: var(--highlight);
		color: inherit;
	}
	/* the finished file, folded away like the questions on Resources */
	.whole-file {
		border: 2px solid var(--ink);
		border-radius: var(--radius);
		interpolate-size: allow-keywords;
	}
	.whole-file summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.9rem 1.25rem;
		font-weight: 700;
		list-style: none;
		cursor: pointer;
	}
	.whole-file summary::-webkit-details-marker {
		display: none;
	}
	.whole-file summary::after {
		content: '';
		flex: none;
		width: 0.9rem;
		height: 0.9rem;
		border-right: 3px solid currentColor;
		border-bottom: 3px solid currentColor;
		border-radius: 2px;
		rotate: 45deg;
		translate: 0 -0.2rem;
		transition:
			rotate var(--spring-duration) var(--spring),
			translate var(--spring-duration) var(--spring);
	}
	.whole-file[open] summary::after {
		rotate: 225deg;
		translate: 0 0.2rem;
	}
	.whole-file::details-content {
		block-size: 0;
		overflow: clip;
		transition:
			block-size 300ms cubic-bezier(0.2, 0.8, 0.2, 1),
			content-visibility 300ms allow-discrete;
	}
	.whole-file[open]::details-content {
		block-size: auto;
	}
	.whole-file > :global(.code-block) {
		padding: 0 1rem 1rem;
	}
	@media (prefers-reduced-motion: reduce) {
		.whole-file summary::after,
		.whole-file::details-content {
			transition: none;
		}
	}
	.next-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 1.5rem;
		margin-top: 1rem;
	}
	@media (width < 50rem) {
		.replace {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
