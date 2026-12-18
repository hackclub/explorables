FROM node:26.15.1-slim AS base
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# node 25+ ships without corepack
RUN npm install -g "$(node -p "require('./package.json').packageManager")"

FROM base AS build
RUN pnpm install --frozen-lockfile
COPY . .
# sveltekit boots the app to analyze routes, which checks every required env var
# encoded images persist between builds
RUN --mount=type=cache,id=explorables-imagetools,target=/app/node_modules/.cache/imagetools \
	echo "imagetools cache: $(ls node_modules/.cache/imagetools | wc -l) files" && \
	DATABASE_URL=postgres://placeholder IP_ENCRYPTION_KEY=build-time-placeholder-not-the-real-key pnpm build

FROM base AS prod-deps
RUN pnpm install --frozen-lockfile --prod --ignore-scripts

FROM node:26.15.1-slim
WORKDIR /app
# behind one https proxy that puts the client address in X-Forwarded-For
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321 ADDRESS_HEADER=x-forwarded-for XFF_DEPTH=1
# room for a 20 MB thumbnail upload (adapter-node allows 512 KB by default)
ENV BODY_SIZE_LIMIT=21M
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY package.json ./
COPY drizzle ./drizzle
COPY scripts/migrate.js scripts/examples.js scripts/decrypt-ip.js ./scripts/
COPY scripts/examples ./scripts/examples
USER node
EXPOSE 4321
CMD ["sh", "-c", "node scripts/migrate.js && exec node build"]
