// Program copy, so names and dates change in one place.
export const Program = {
	NAME: 'Explorables Challenge',
	PART_2_OPENS: 'December 7',
	CONTACT_EMAIL: 'explorables@hackclub.com',
	// The guide for teachers (a PDF in static/), linked under each sign-up once there is one: until then, null, and the
	// link doesn't show.
	TEACHER_GUIDE: null as string | null,
	// For search results and link previews: the landing page's own copy, word for word.
	DESCRIPTION:
		'Build an interactive website that explains anything, and earn free prizes like stickers, thermal printers, and an all-expenses-paid hackathon trip.',

	// Required on every YSWS site (all but the last): https://docs.hackclub.com/handbook/how-to-run-a-ysws/ysws-website-requirements
	// The last is this site's source, whose README credits the work it uses (sounds, fonts and more).
	FOOTER_LINKS: [
		['Hack Club', 'https://hackclub.com'],
		['Terms & Privacy', 'https://hackclub.com/privacy-and-terms'],
		['Fulfillment bounty', 'https://forms.hackclub.com/bounty'],
		['Security', 'https://security.hackclub.com'],
		['Source code', 'https://github.com/hackclub/explorables']
	]
} as const;
