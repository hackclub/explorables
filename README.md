# Explorables Challenge

The site for the Explorables Challenge (Hack Club and CodeAI, after Hour of AI): an RSVP landing page now, and the
platform people sign into for the whole event as it grows. Today it also takes waitlist signups with an AI Makerspace
project. SvelteKit (TypeScript) and Postgres.

## Develop

Needs Node 26, pnpm 12 and PostgreSQL.

```sh
pnpm install
createdb explorables
cp .env.example .env    # then set DATABASE_URL, and Hack Club Auth if you want to log in
pnpm db:migrate
pnpm dev                # http://localhost:4321
```

To log in without real Hack Club Auth credentials, run `pnpm mock-hca` and use the mock settings in `.env.example`.

- `pnpm check`: TypeScript and Svelte types.
- `pnpm lint` / `pnpm format`: Biome for TypeScript, CSS and JSON; Prettier for `.svelte` files.
- `pnpm test`: unit tests (`src/**/*.test.ts`) and whole-app tests (`tests/`), which build the app, run it the way
  production does, and use it over plain HTTP like a browser without JavaScript. They need a local `explorables_test`
  database (`createdb explorables_test`), or set `TEST_DATABASE_URL`. They never touch the development database.
- `pnpm verify`: all of the above.
- `pnpm db:generate`: a new migration in `drizzle/` from changes to `src/lib/server/db/schema.ts`.

### Where things are

- `src/routes/`: pages. `+page.svelte` is the landing page; `(site)/` holds the rest (signup, status, admin),
  which share the header in `(site)/+layout.svelte`.
- `src/lib/`: shared code. `server/` only runs on the server (database, Hack Club Auth, sessions).
- `src/lib/landing/explorable.ts`: the floating "explorable" word's physics.
- `src/lib/sounds.ts`: button sounds (`{@attach buttonSound(SOUNDS.ps5Dull)}`).
- `src/lib/styles/`: `tokens.css` (fonts, colors, the `--spring` easing), `application.css` (the plain pages) and
  `landing.css`.

Forms work without JavaScript (plain posts, redirects, re-rendered errors); `use:enhance` makes them smoother when it's
there.

## Deploy

A Docker image (see `Dockerfile`): port 4321, health check `/up`, migrations run on start. Set `DATABASE_URL`,
`HACK_CLUB_AUTH_CLIENT_ID`, `HACK_CLUB_AUTH_CLIENT_SECRET` and `ADMIN_SLACK_IDS`. The server answers for
`*.hackclub.com` and `*.k.hackclub.dev`; add other hosts to `EXTRA_HOSTS`. In the Hack Club Auth app, enable the
`openid`, `email`, `profile` and `slack_id` scopes and add `https://<host>/auth/callback` as a redirect URI for each
host.
