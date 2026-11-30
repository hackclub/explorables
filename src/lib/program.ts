export const Program = {
	NAME: 'Explorables Challenge',
	LAUNCH_DATE: 'December 7',
	CONTACT_EMAIL: 'explorables@hackclub.com',
	EDUCATOR_GUIDE: '/educator-guide',
	EDUCATOR_GUIDE_PDF: '/educator-guide.pdf',
	// matches the landing page's copy word for word
	DESCRIPTION:
		'Build an interactive website that explains anything, and earn free prizes like stickers, thermal printers, and an all-expenses-paid hackathon trip.',

	// all but the last are required on every YSWS site: https://docs.hackclub.com/handbook/how-to-run-a-ysws/ysws-website-requirements
	FOOTER_LINKS: [
		['Hack Club', 'https://hackclub.com'],
		['Terms & Privacy', 'https://hackclub.com/privacy-and-terms'],
		['Fulfillment bounty', 'https://forms.hackclub.com/bounty'],
		['Security', 'https://security.hackclub.com'],
		['Source code', 'https://github.com/hackclub/explorables']
	]
} as const;
