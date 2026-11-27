# syntax=docker/dockerfile:1
# Two images from one file: the API with ffmpeg, and the web built and served by Caddy.
# Each stage takes only what it needs, so a change of sources never reinstalls dependencies.

# The Node that package.json pins, so pnpm never downloads another.
ARG NODE=node:24.21.0-slim

FROM ${NODE} AS manifests
RUN npm install --global pnpm@11.17.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/studio/package.json packages/studio/

# The web imports only types from the other packages, so its build needs its own dependencies alone.
FROM manifests AS web-deps
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  pnpm install --frozen-lockfile --store-dir /pnpm/store --filter @long-video/web

FROM web-deps AS web-build
COPY tsconfig.base.json ./
COPY apps/web apps/web
RUN pnpm --filter @long-video/web build

# Without scripts: the root's `prepare` installs git hooks, which an image has no use for.
FROM manifests AS api-deps
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  pnpm install --frozen-lockfile --prod --ignore-scripts --store-dir /pnpm/store \
  --filter "@long-video/api..."

FROM ${NODE} AS api
RUN apt-get update \
  && apt-get install --yes --no-install-recommends ffmpeg \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
WORKDIR /app
# The films live in a volume that starts from this directory, so it belongs to the user the API runs as.
RUN mkdir .data && chown node:node .data
COPY --from=api-deps /app/node_modules node_modules
COPY --from=api-deps /app/packages/studio/node_modules packages/studio/node_modules
COPY --from=api-deps /app/apps/api/node_modules apps/api/node_modules
COPY packages/studio packages/studio
COPY apps/api apps/api
USER node
CMD ["node", "apps/api/src/main.ts"]

FROM caddy:2.10-alpine AS web
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=web-build /app/apps/web/dist /srv
