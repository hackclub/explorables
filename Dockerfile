# Production image: SvelteKit's Node server on port 4321.
# To build and run by hand:
#   docker build -t explorables .
#   docker run -p 4321:4321 -e DATABASE_URL=... -e EXTRA_HOSTS=localhost explorables
# Config is all environment variables (see README.md and .env.example). Migrations run on start.

FROM node:26-slim AS base
# Node 25+ no longer ships corepack, so install the pinned pnpm directly.
RUN npm install -g pnpm@12.5.1
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

FROM base AS build
RUN pnpm install --frozen-lockfile
COPY . .
# The build checks that the settings exist, but reads them only when the server starts: a placeholder is enough here
# (nothing from it ends up in the image).
RUN DATABASE_URL=postgres://placeholder pnpm build

FROM base AS prod-deps
RUN pnpm install --frozen-lockfile --prod --ignore-scripts

FROM node:26-slim
WORKDIR /app
# Behind the hosting proxy: requests arrive as https (the Node server's default) with the visitor's address in
# X-Forwarded-For, one proxy deep.
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321 ADDRESS_HEADER=x-forwarded-for XFF_DEPTH=1
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY package.json ./
COPY drizzle ./drizzle
COPY scripts/migrate.js ./scripts/
USER node
EXPOSE 4321
CMD ["sh", "-c", "node scripts/migrate.js && exec node build"]
