# syntax=docker/dockerfile:1
# Build context is the repo root: docker build -f apps/api/Dockerfile .

FROM node:26.13.1-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5 AS base
WORKDIR /app

# Node 26 has no corepack, so pnpm is installed with npm.
FROM base AS pnpm
RUN npm install -g pnpm@10.34.9

FROM pnpm AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY apps/gatekeeper/package.json apps/gatekeeper/
COPY apps/backup/package.json apps/backup/
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile
COPY tsconfig.base.json ./
COPY design/tokens.css design/
COPY packages/shared packages/shared
COPY packages/db packages/db
COPY apps/web apps/web
COPY apps/api apps/api
RUN pnpm --filter @vigia/web build
# Tests and the e2e server never ship: they are removed here, before the final
# stage copies the pruned tree (a rm in the final stage would keep them in a layer).
RUN rm apps/api/src/e2e-server.ts \
    && find apps/api/src packages/shared/src packages/db/src -name '*.test.ts' -delete \
    && rm -rf apps/api/test

# Production dependencies only (api + shared + db).
FROM pnpm AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY apps/gatekeeper/package.json apps/gatekeeper/
COPY apps/backup/package.json apps/backup/
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --prod --filter @vigia/api...

FROM base AS runtime
# The pinned base ships Alpine packages with known fixes already released
# (busybox, openssl): upgrade them so the image scan stays clean.
RUN apk upgrade --no-cache
# No package manager in the final image: nothing to install or update at runtime.
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
    /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg
ENV NODE_ENV=production
# The repo layout is kept under /app: the API finds ../../../web/dist
# relative to its own source files, and Node resolves the @vigia/shared and
# @vigia/db symlinks to packages/*/src; the migrations live in packages/db/drizzle.
COPY --from=prod-deps /app/node_modules /app/node_modules
COPY --from=prod-deps /app/apps/api/node_modules /app/apps/api/node_modules
COPY --from=prod-deps /app/packages/shared/node_modules /app/packages/shared/node_modules
COPY --from=prod-deps /app/packages/db/node_modules /app/packages/db/node_modules
COPY --from=build /app/package.json /app/package.json
COPY --from=build /app/apps/api/package.json /app/apps/api/package.json
COPY --from=build /app/apps/api/src /app/apps/api/src
COPY --from=build /app/packages/shared/package.json /app/packages/shared/package.json
COPY --from=build /app/packages/shared/src /app/packages/shared/src
COPY --from=build /app/packages/db/package.json /app/packages/db/package.json
COPY --from=build /app/packages/db/src /app/packages/db/src
COPY --from=build /app/packages/db/drizzle /app/packages/db/drizzle
COPY --from=build /app/apps/web/dist /app/apps/web/dist
# Files stay owned by root: the app user can read them but not change them.
LABEL org.opencontainers.image.source="https://github.com/ariinromeror/vigia"
LABEL org.opencontainers.image.description="Vigía API and web"
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "apps/api/src/main.ts"]
