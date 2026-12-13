# syntax=docker/dockerfile:1
# Build context is the repo root: docker build -f apps/gatekeeper/Dockerfile .

FROM node:26.13.1-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5 AS base
WORKDIR /app

# Node 26 has no corepack, so pnpm is installed with npm.
FROM base AS pnpm
RUN npm install -g pnpm@10.34.9

# Production dependencies only (gatekeeper + shared).
FROM pnpm AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY apps/gatekeeper/package.json apps/gatekeeper/
COPY apps/backup/package.json apps/backup/
COPY packages/shared/package.json packages/shared/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --prod --filter @vigia/gatekeeper...

# Sources without tests: they are removed here, before the final stage copies the
# tree (a rm in the final stage would keep them in a layer).
FROM base AS source
COPY apps/gatekeeper/package.json apps/gatekeeper/
COPY apps/backup/package.json apps/backup/
COPY apps/gatekeeper/src apps/gatekeeper/src
COPY packages/shared/package.json packages/shared/
COPY packages/shared/src packages/shared/src
RUN find apps/gatekeeper/src packages/shared/src -name '*.test.ts' -delete \
    && rm -rf apps/gatekeeper/src/test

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
COPY --from=prod-deps /app/apps/gatekeeper/node_modules /app/apps/gatekeeper/node_modules
COPY --from=prod-deps /app/packages/shared/node_modules /app/packages/shared/node_modules
COPY --from=prod-deps /app/package.json /app/package.json
COPY --from=source /app/apps/gatekeeper /app/apps/gatekeeper
COPY --from=source /app/packages/shared /app/packages/shared
# Files stay owned by root: the app user can read them but not change them.
LABEL org.opencontainers.image.source="https://github.com/ariinromeror/vigia"
LABEL org.opencontainers.image.description="Vigía gatekeeper"
# The compose file overrides the user with 1000:<docker group id> to reach the socket.
USER node
EXPOSE 4000
# A TCP connect is enough: the gatekeeper rejects any caller that is not the API,
# so an HTTP request from here would be refused even when it is healthy.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD node -e "require('node:net').connect(4000,'127.0.0.1').on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))"
CMD ["node", "apps/gatekeeper/src/main.ts"]
