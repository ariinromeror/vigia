# syntax=docker/dockerfile:1
# Build context is the repo root: docker build -f apps/worker/Dockerfile .

FROM node:26.13.1-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5 AS base
WORKDIR /app

# Node 26 has no corepack, so pnpm is installed with npm.
FROM base AS pnpm
RUN npm install -g pnpm@10.34.9

# Production dependencies only (worker + shared + db).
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
    pnpm install --frozen-lockfile --prod --filter @vigia/worker...

# Sources without tests: they are removed here, before the final stage copies the
# tree (a rm in the final stage would keep them in a layer).
FROM base AS source
COPY apps/worker/package.json apps/worker/
COPY apps/worker/src apps/worker/src
COPY packages/shared/package.json packages/shared/
COPY packages/shared/src packages/shared/src
COPY packages/db/package.json packages/db/
COPY packages/db/src packages/db/src
RUN find apps/worker/src packages/shared/src packages/db/src -name '*.test.ts' -delete

FROM base AS runtime
# The pinned base ships Alpine packages with known fixes already released
# (busybox, openssl): upgrade them so the image scan stays clean.
RUN apk upgrade --no-cache
# No package manager in the final image: nothing to install or update at runtime.
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
    /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg
ENV NODE_ENV=production
# The repo layout is kept under /app: Node resolves the @vigia/shared symlink
# to packages/shared/src.
COPY --from=prod-deps /app/node_modules /app/node_modules
COPY --from=prod-deps /app/apps/worker/node_modules /app/apps/worker/node_modules
COPY --from=prod-deps /app/packages/shared/node_modules /app/packages/shared/node_modules
COPY --from=prod-deps /app/packages/db/node_modules /app/packages/db/node_modules
COPY --from=prod-deps /app/package.json /app/package.json
COPY --from=source /app/apps/worker /app/apps/worker
COPY --from=source /app/packages/shared /app/packages/shared
COPY --from=source /app/packages/db /app/packages/db
# Files stay owned by root: the app user can read them but not change them.
LABEL org.opencontainers.image.source="https://github.com/ariinromeror/vigia"
LABEL org.opencontainers.image.description="Vigía worker"
USER node
# No port: the worker only makes outgoing connections. Healthy = process alive.
CMD ["node", "apps/worker/src/main.ts"]
