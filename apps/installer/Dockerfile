# syntax=docker/dockerfile:1
# Build context is the repo root: docker build -f apps/installer/Dockerfile .

FROM node:26.13.1-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5 AS base
WORKDIR /app

# Node 26 has no corepack, so pnpm is installed with npm.
FROM base AS pnpm
RUN npm install -g pnpm@10.34.9

# Production dependencies only (installer + shared).
FROM pnpm AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/installer/package.json apps/installer/
COPY packages/shared/package.json packages/shared/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --prod --filter @vigia/installer...

# Sources without tests, fixtures or test helpers: removed here so no layer keeps them.
FROM base AS source
COPY apps/installer/package.json apps/installer/
COPY apps/installer/src apps/installer/src
COPY packages/shared/package.json packages/shared/
COPY packages/shared/src packages/shared/src
RUN find apps/installer/src packages/shared/src -name '*.test.ts' -delete \
    && rm -rf apps/installer/src/test-support apps/installer/src/attestation/fixtures

FROM base AS runtime
# Upgrade the packages of the pinned base that have fixes released.
RUN apk upgrade --no-cache
# No package manager in the final image: nothing to install or update at runtime.
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
    /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg
ENV NODE_ENV=production
# The repo layout is kept under /app: Node resolves the @vigia/shared symlink
# to packages/shared/src.
COPY --from=prod-deps /app/node_modules /app/node_modules
COPY --from=prod-deps /app/apps/installer/node_modules /app/apps/installer/node_modules
COPY --from=prod-deps /app/packages/shared/node_modules /app/packages/shared/node_modules
COPY --from=prod-deps /app/package.json /app/package.json
COPY --from=source /app/apps/installer /app/apps/installer
COPY --from=source /app/packages/shared /app/packages/shared
LABEL org.opencontainers.image.source="https://github.com/ariinromeror/vigia"
LABEL org.opencontainers.image.description="Vigia installer (one request, one container)"
# Root, without any capability: it reads the files only root may read (its key and its configuration).
USER root
ENTRYPOINT ["node", "apps/installer/src/main.ts"]
