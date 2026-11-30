<script lang="ts">
	// The Educator Guide: a page to read (the "Teacher?" links' destination), and, printed (pnpm educator-guide,
	// scripts/educator-guide.js), its PDF (static/educator-guide.pdf, behind the "Open the PDF" button). One layout for
	// both, styled by styles/educator-guide.css: the landing page's sky behind the cover, its foliage at the very end.
	// On paper the cover is page 1 and the rest flows onto US Letter pages, each under the logo header: paginate() lays
	// them out (.guide-paper, hidden on screen). Links are absolute, so they still go to the site from the PDF (printed
	// from a local copy, a link to "/" would go to that copy).
	import '#lib/styles/educator-guide.css';
	import type { Attachment } from 'svelte/attachments';
	import foliageLeft from '#lib/assets/images/landing/foliage-left.webp';
	import foliageRight from '#lib/assets/images/landing/foliage-right.webp';
	import Head from '#lib/components/Head.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import PartnerLogos from '#lib/components/PartnerLogos.svelte';
	import { Program } from '#lib/program.ts';

	const SITE = 'https://explorables.hackclub.com';
	const WORKSHOP = 'https://hack.club/explorable-teacher-workshop';
	const EMAIL = `mailto:${Program.CONTACT_EMAIL}`;
	const DESCRIPTION =
		'For educators: the Explorables Challenge is a free online challenge where teens build interactive websites that explain ideas through play. Share it with your students, or run a short workshop in your class.';

	// Pages for paper: the text after the cover (the flow), copied block by block onto sheets the size of a printed
	// page, a new one whenever the next block wouldn't fit. A paragraph that doesn't fit splits between words (as many
	// lines as fit), a list between its items; a heading never ends a sheet, going over with what follows it. Laid out in print sizes all along (.guide-paper is off screen
	// until printed), once the fonts are in, so it's ready for printing from the browser too.
	const paginate: Attachment<HTMLElement> = (flow) => {
		const paper = flow.parentElement?.querySelector('.guide-paper');
		const header = flow.parentElement?.querySelector('.guide-header-source > *');
		if (!paper || !header) return;
		let cancelled = false;

		let body: HTMLElement;
		const newSheet = () => {
			const sheet = document.createElement('div');
			sheet.className = 'guide-sheet';
			body = document.createElement('div');
			body.className = 'guide-sheet-body guide-text';
			sheet.append(header.cloneNode(true), body);
			paper.append(sheet);
		};
		const fits = () => {
			const last = body.lastElementChild;
			return !last || last.getBoundingClientRect().bottom <= body.getBoundingClientRect().bottom + 0.5;
		};
		const isHeading = (el: Element | null) => !!el && /^H[1-6]$/.test(el.tagName);
		// (A paragraph: the most words that fit stay here, the rest is returned for the next sheet; all of it if none fit.)
		const splitParagraph = (copy: HTMLElement) => {
			const spaces: [Text, number][] = [];
			const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
			for (let text = walker.nextNode() as Text | null; text; text = walker.nextNode() as Text | null) {
				for (const space of text.data.matchAll(/\s+/g)) spaces.push([text, space.index]);
			}
			const part = copy.cloneNode(false) as HTMLElement;
			body.append(part);
			const range = document.createRange();
			const fill = (i: number) => {
				range.setStart(copy, 0);
				range.setEnd(...spaces[i]);
				part.replaceChildren(range.cloneContents());
			};
			let [lo, hi] = [-1, spaces.length - 1];
			while (lo < hi) {
				const mid = (lo + hi + 1) >> 1;
				fill(mid);
				if (fits()) lo = mid;
				else hi = mid - 1;
			}
			if (lo < 0) {
				part.remove();
				return copy;
			}
			fill(lo);
			range.setStart(...spaces[lo]);
			range.setEnd(copy, copy.childNodes.length);
			const rest = copy.cloneNode(false) as HTMLElement;
			rest.append(range.cloneContents());
			return rest;
		};

		document.fonts.ready.then(() => {
			if (cancelled) return;
			paper.replaceChildren();
			newSheet();
			for (const block of flow.children) {
				if (block.classList.contains('guide-foliage')) continue;
				const copy = block.cloneNode(true) as HTMLElement;
				body.append(copy);
				if (fits()) continue;
				copy.remove();
				// (A list: as many of its items as fit here, the rest on the next sheet, numbered on from them.)
				let rest = copy;
				if (copy.tagName === 'P') rest = splitParagraph(copy);
				else if (/^[OU]L$/.test(copy.tagName)) {
					const part = copy.cloneNode(false) as HTMLElement;
					body.append(part);
					const items = [...copy.children];
					let n = 0;
					while (n < items.length) {
						part.append(items[n]);
						if (!fits()) {
							items[n].remove();
							break;
						}
						n++;
					}
					if (n === 0) part.remove();
					rest = copy.cloneNode(false) as HTMLElement;
					rest.append(...items.slice(n));
					if (copy.tagName === 'OL' && n > 0) rest.style.counterReset = `guide-step ${n}`;
				}
				const carried = isHeading(body.lastElementChild) ? [body.lastElementChild as Element] : [];
				newSheet();
				body.append(...carried, rest);
			}
		});
		return () => {
			cancelled = true;
		};
	};
</script>

<Head title="Educator Guide" description={DESCRIPTION} indexed />

{#snippet partners()}
	<div class="guide-partners">
		<p>in partnership with</p>
		<PartnerLogos />
	</div>
{/snippet}

<!-- The logo header over each printed page after the cover (paginate copies it). -->
{#snippet header()}
	<div class="guide-header" aria-hidden="true">
		<Logo href={SITE} class="guide-header-logo" />
		{@render partners()}
	</div>
{/snippet}

<div class="guide">
	<article class="guide-page guide-page--cover guide-text">
		<!-- (On paper, the foliage grows from the cover's bottom edge: the last page may have no room for it.) -->
		<img src={foliageLeft} alt="" width="612" height="912" class="guide-foliage guide-foliage--left" />
		<img src={foliageRight} alt="" width="973" height="912" class="guide-foliage guide-foliage--right" />
		<div class="guide-lockup">
			<Logo href={SITE} class="guide-lockup-logo" />
			{@render partners()}
		</div>

		<h1 class="guide-title">Explorables Challenge: <span>Educator Guide</span></h1>
		<p class="guide-open-pdf">
			<a href={Program.EDUCATOR_GUIDE_PDF} target="_blank" rel="noopener">Open the PDF</a>
		</p>

		<p class="guide-dear">Dear educator,</p>
		<p>
			Every student has questions that bug them. Why do buses always arrive in pairs? Why does pressing a guitar string
			make a higher note? Why is the street hotter than the park? The Explorables Challenge asks teens to pick one of
			those questions and build a small interactive website that lets anyone play their way to the answer.
		</p>
		<p>
			We call them <strong><em>explorables</em></strong>: explanations that you can explore, with draggable sliders,
			simulations to play with, diagrams that react to your input. They are the opposite of slideshows, and they're one
			of the best ways to get a teenager to truly understand an idea, because you cannot build an interactive
			explanation of something you don't understand.
		</p>
		<p>
			You do not need to teach this, grade anything, or know how to code! Students participate in the Explorables
			Challenge on their own time, in a free online community. We provide all the guides, online sessions, and
			mentorship.
		</p>
		<p>
			There are two ways you can help: tell your students about it, or sign up to run a short workshop in your class.
		</p>
	</article>

	<div class="guide-page guide-page--end guide-text" {@attach paginate}>
		<h2>Key details</h2>
		<ul>
			<li>
				<strong>What:</strong> Students build and publish an explorable, an interactive web page that explains any idea through
				play. They can build solo or work in teams of up to three.
			</li>
			<li>
				<strong>Who:</strong> Teens aged 13 to 18 (inclusive), anywhere in the world. No prior coding experience required.
			</li>
			<li>
				<strong>When:</strong> The challenge opens on Monday, December 7, 2026, during Computer Science Education Week, and
				runs into the new year. Students can sign up now to be notified.
			</li>
			<li><strong>Cost:</strong> Free!</li>
			<li>
				<strong>Prizes:</strong> Every student who submits a qualifying explorable gets a sticker pack. Stronger and additional
				explorables earn hardware such as thermal printers, drawing tablets, and smartwatches. The top 50 US participants
				are invited to an all-expenses-paid hackathon in San Francisco in March 2027.
			</li>
			<li>
				<strong>Website:</strong>
				<a href={SITE} target="_blank" rel="noopener">explorables.hackclub.com</a>
			</li>
			<li>
				<strong>Teacher workshop signup</strong>:
				<a href={WORKSHOP} target="_blank" rel="noopener"> hack.club/explorable-teacher-workshop </a>
			</li>
			<li>
				<strong>Email</strong>: <a href={EMAIL}>{Program.CONTACT_EMAIL}</a> (we aim to reply within two business days)
			</li>
		</ul>

		<h2>Who is behind this?</h2>
		<p>
			Hack Club is a nonprofit network of 100,000+ high schoolers in 119 countries who learn by building things
			together. Our programs are peer-led and free, and we have been running them since 2014. Our most recent challenge,
			Stardance, was run in partnership with NASA, and we shipped 22,000+ prizes to teenagers in 48 US states and 123
			countries. This challenge is the next step after Hour of AI!
		</p>

		<h2>Two ways for you to help</h2>
		<h3>Option A: Spread the word (10 minutes)</h3>
		<ul>
			<li>
				Students can sign up now at <a href={SITE} target="_blank" rel="noopener"> explorables.hackclub.com </a>!
			</li>
			<li>
				Share the link in your LMS, on the board, or in a class announcement. Students sign up themselves; there is no
				class registration.
			</li>
			<li>
				Pass this guide to a colleague in another subject. Some of the best explorables are about history, music, and
				civics.
			</li>
		</ul>
		<p>That is it! Students take it from there, on their own time, with our guides and community.</p>
		<h3>Option B: Run a workshop in your class (1-2 class periods)</h3>
		<p>
			If you would like to go further, sign up at <a href={WORKSHOP} target="_blank" rel="noopener">
				hack.club/explorable-teacher-workshop
			</a>. We will collect your contact information and send you the workshop materials when the challenge opens on
			December 7.
		</p>
		<ul>
			<li>
				The workshop is a beginner-friendly session that you run yourself in one or two class periods. No coding
				background is needed; the materials are written so that a non-CS teacher can lead it!
			</li>
			<li>
				Every student leaves with a first version of their own explorable that includes one page, one interaction, and a
				few short paragraphs. Students who want to keep it going can work on it over winter break and submit it to the
				challenge.
			</li>
			<li>
				The materials include a step-by-step facilitator guide, a short slide deck, a starter file that students can
				edit, and a planning worksheet.
			</li>
		</ul>
		<p>
			Students who cannot attend a classroom workshop can join Hack Club's online sessions instead. All they have to do
			is sign up on <a href={SITE} target="_blank" rel="noopener"> explorables.hackclub.com </a>.
		</p>

		<h2>What is an explorable?</h2>
		<p>
			An <strong>explorable explanation</strong>, or "explorable" for short, is something that explains an idea through
			play. Instead of just reading about the idea, the reader changes something and watches what happens.
		</p>
		<h3>Some examples of explorables (available on the website)</h3>
		<ul>
			<li>
				<strong>Parable of the Polygons</strong>, by Vi Hart and Nicky Case (<a
					href="http://ncase.me/polygons"
					target="_blank"
					rel="noopener"
				>
					ncase.me/polygons
				</a>).<br />Drag shapes around a neighborhood and see how tiny individual preferences create segregation. Social
				studies, math, civics. About 10 minutes.
			</li>
			<li>
				<strong>To Build a Better Ballot</strong>, by Nicky Case (<a
					href="http://ncase.me/ballot"
					target="_blank"
					rel="noopener"
				>
					ncase.me/ballot
				</a>).<br />Move candidates and voters and watch different voting systems pick different winners. Civics,
				statistics. About 20 minutes.
			</li>
			<li>
				<strong>The Taxicab Problem</strong>, by Gal Green (<a
					href="http://galgreen.com/TaxiCabProblem"
					target="_blank"
					rel="noopener"
				>
					galgreen.com/TaxiCabProblem
				</a>).<br />A witness says the cab was blue. How sure should we be? Adjust the numbers and feel Bayes' theorem
				click. Statistics. About 8 minutes.
			</li>
			<li>
				<strong>How to Make a Good Puzzle</strong>, by Tom Hermans (<a
					href="http://auroriax.com/puzzle-explorable"
					target="_blank"
					rel="noopener"
				>
					auroriax.com/puzzle-explorable
				</a>).<br />Solve tiny puzzles that teach puzzle design itself. Game design, logic. About 15 minutes.
			</li>
			<li>
				<strong>Berlin 8:00 a.m.</strong>, by Dirk Brockmann (<a
					href="http://complexity-explorables.org/explorables/berlin-8-am"
					target="_blank"
					rel="noopener"
				>
					complexity-explorables.org/explorables/berlin-8-am
				</a>).<br />Turn up the variation in driver behavior and watch phantom traffic jams appear. Physics, complex
				systems. About 5 minutes.
			</li>
		</ul>
		<p>
			More than a hundred others, across every subject, are available at <a
				href="http://explorabl.es"
				target="_blank"
				rel="noopener"
			>
				explorabl.es
			</a>!
		</p>
		<h2>Ideas by subject</h2>
		<p>
			The best starting points are questions that students already have. These are some prompts that can spark that
			question:
		</p>
		<ul>
			<li>Math and statistics: How does compound interest explode?</li>
			<li>Physics: Why does pressing a guitar string make a higher note?</li>
			<li>Biology: How does a virus spread through a school?</li>
			<li>Chemistry: Why does bread go stale?</li>
			<li>Earth and space: Why are there seasons?</li>
			<li>Civics and government: How does gerrymandering work?</li>
			<li>History: How did a rumor spread in 1692 Salem?</li>
			<li>Economics and social studies: Why does the lunch line get so long?</li>
			<li>English and language: How does a sentence change meaning when you move one word?</li>
			<li>Music and art: Why do some chords sound tense?</li>
			<li>Computer science: How does a sorting algorithm actually move things?</li>
			<li>PE and health: How does a jump shot's arc work?</li>
		</ul>

		<h2>How your students can participate</h2>
		<ol>
			<li>
				<strong>Finish an Hour of AI activity (optional).</strong> AI Makerspace is a high school activity that directs
				students to the Explorables Challenge at the end. Students who submit a link to their finished AI Makerspace
				project at <a href={SITE} target="_blank" rel="noopener">explorables.hackclub.com</a> get free stickers mailed to
				them.
			</li>
			<li>
				<strong>Sign up at explorables.hackclub.com with an email address</strong>. Participants must be 13 to 18.
			</li>
			<li>
				<strong>Build their website with any tool:</strong> plain HTML and JavaScript, p5.js, or any other frameworks
				are all allowed. Hack Club will release beginner guides and host online sessions and AMAs with engineers during
				the challenge. Students can ask questions in the Hack Club Slack (<a
					href="https://hackclub.com/slack"
					target="_blank"
					rel="noopener"
				>
					hackclub.com/slack
				</a>), a moderated community for 13- to 18-year-olds.
			</li>
			<li>
				<strong>Ship it:</strong> publish their explorable at a public URL, and ensure that the source code is public.
			</li>
			<li>
				<strong>Submit</strong> the live link and the code link on the platform. Submitting early is encouraged; students
				can keep improving until the end of the challenge.
			</li>
			<li>
				<strong>Play and vote on other students' explorables</strong>. Votes may inform prizes and finalist selection,
				but they are never the only factor.
			</li>
			<li>
				The top 50 US participants are invited to an <strong>all-expenses-paid trip to San Francisco</strong> in March 2027.
			</li>
		</ol>
		<h2>CSTA Standards</h2>
		<p>
			Building an explorable is a computational artifact, a model, and a piece of explanatory writing at once. In the
			2026 CSTA standards it maps to HS-ALG-PS-01, HS-ALG-IM-09 (inclusive, accessible design, with a website as CSTA's
			own example), HS-PRO-PD-14, HS-PRO-TR-20, and HS-DAT-DC-21; in the 2017 CSTA codes most state standards still
			mirror, to 3A-AP-13, 3A-AP-16, 3A-AP-19, 3A-AP-21, 3A-AP-23, and 3A-IC-24. It also fits ISTE 1.4, 1.5, and 1.6;
			NGSS Practice 2 (developing and using models) and HS-ETS1-4; and Common Core MP4, W.9-10.2, and W.9-10.6.
		</p>

		<h2>Teacher FAQ</h2>
		<ul>
			<li>
				<strong>Do I need to know how to code?</strong> No, you can just help spread the word! The workshop is also written
				so a non-CS teacher can run it, and students can troubleshoot with each other, the guides, and the Slack community.
			</li>
			<li>
				<strong>I teach history, English, or art. Is this for me?</strong> Yes. Some of the best explorables ever made are
				about voting systems, segregation, and color. The ideas section above has examples for different subjects.
			</li>
			<li>
				<strong>Does my school need to sign anything?</strong> No. Students sign up directly, and no school data is involved.
			</li>
			<li>
				<strong>My students are complete beginners. Isn't it difficult to build an interactive website?</strong> The first
				version of an interactive site contains one slider and three paragraphs, and is totally within range for most beginner
				students.
			</li>
			<li>
				<strong>Can students use ChatGPT, Claude, or Copilot?</strong> Students may use AI to assist in writing and debugging
				code, but not to generate images or other assets. Students should also not use AI to generate the whole project; they
				should understand every line.
			</li>
			<li>
				<strong>Anything else?</strong> Email <a href={EMAIL}>{Program.CONTACT_EMAIL}</a> with "Teacher" in the subject. We
				will get back to you within 2 business days!
			</li>
		</ul>
		<h2>Example kickoff script</h2>
		<p>
			"One quick thing before we start. There's a free challenge starting December 7 called the Explorables Challenge.
			You can pick any topic you've ever wondered about, like why buses show up in pairs or why bread goes stale, and
			build an interactive website that explains it. Something playful for others to try.
		</p>
		<p>
			It's run by Hack Club, a nonprofit for teenagers who build things, in partnership with Hour of AI. It's for
			everyone 13 to 18, it's completely free, and you don't need to know how to code. There will be guides, online
			sessions, and a community to help you.
		</p>
		<p>
			If you submit a project, you can get prizes mailed to your house, like stickers, mini printers, or drawing
			tablets. The top 50 participants in the US get flown to San Francisco in March for a hackathon, all expenses paid!
		</p>
		<p>
			You can sign up at <a href={SITE} target="_blank" rel="noopener">explorables.hackclub.com</a>. If you already did
			the Hour of AI activity, you can submit that and get free stickers. Check it out tonight, and if you make
			something, show me."
		</p>
		<!-- (On screen, the foliage grows from the guide's last edge.) -->
		<img src={foliageLeft} alt="" width="612" height="912" class="guide-foliage guide-foliage--left" />
		<img src={foliageRight} alt="" width="973" height="912" class="guide-foliage guide-foliage--right" />
	</div>

	<div class="guide-header-source" hidden>{@render header()}</div>
	<div class="guide-paper" aria-hidden="true"></div>
</div>
