# Explorables Challenge

The site for Hack Club's Explorables Challenge, built with SvelteKit and Postgres.

```sh
pnpm install && createdb explorables && createdb explorables_test && cp .env.example .env && pnpm db:migrate  # first time
pnpm dev                              # http://localhost:4321, with a mock HCA
pnpm format && pnpm verify            # before committing
pnpm db:generate && pnpm db:migrate   # after changing src/lib/server/db/schema.ts
pnpm og-image && pnpm educator-guide  # with pnpm dev running, after changing the hero or the guide
```

## Credits

The site uses others' work under these licenses (each license's terms also sit beside the files):

- Guitar sounds (`src/lib/assets/sounds/guitar/`, details in its `CREDITS.txt`): "guitar-acoustic" from
  [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) by Nicholaus P. Brosowsky,
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Trimmed, faded out, mixed to mono and re-encoded.
- Button and typing sounds (`src/lib/assets/sounds/*.mp3`): [Button Sounds](https://buttons.joshwcomeau.com) by Josh
  Comeau, MIT (`src/lib/assets/sounds/BUTTON-SOUNDS-LICENSE.txt`).
- Fonts (`src/lib/assets/fonts/`): [Tilt Warp](https://github.com/googlefonts/Tilt-Fonts) by Andy Clymer and
  [Instrument Sans](https://github.com/Instrument/instrument-sans) by the Instrument Sans Project Authors, both under
  the [SIL Open Font License 1.1](https://openfontlicense.org) (`OFL.txt` beside each).
- Example screenshots (`src/lib/assets/images/below/example-*.png`): pictures of the explorables they link to, by
  their creators, who are named on the page.
- Prize photos (`src/lib/assets/images/below/prize-*.webp`, `src/lib/assets/images/prizes/`): product photos of the
  prizes, which belong to their makers. Cut out, turned and resized.
- Logos: Hour of AI, CodeAI and OpenAI's logos belong to them.
