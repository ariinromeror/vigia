# syntax=docker/dockerfile:1
# Build context is the repo root: docker build -f apps/backup/Dockerfile .

FROM node:26.13.1-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5 AS base
WORKDIR /app

# Node 26 has no corepack, so pnpm is installed with npm.
FROM base AS pnpm
RUN npm install -g pnpm@10.34.9

# PostgreSQL 18 client tools (pg_dump, pg_restore) taken from the same image the stack
# runs, so the dump format always matches the server. Alpine's own client may lag behind.
FROM postgres:18.7-alpine@sha256:0115267ab5a509022df9319c77be365cef335adb71556c75f60f5360ee247e71 AS pgtools

# Production dependencies only (backup + shared + db).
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
    pnpm install --frozen-lockfile --prod --filter @vigia/backup...

# Sources without tests or test helpers: removed here so no layer keeps them.
FROM base AS source
COPY apps/backup/package.json apps/backup/
COPY apps/backup/src apps/backup/src
COPY packages/shared/package.json packages/shared/
COPY packages/shared/src packages/shared/src
COPY packages/db/package.json packages/db/
COPY packages/db/src packages/db/src
RUN find apps/backup/src packages/shared/src packages/db/src -name '*.test.ts' -delete \
    && rm -rf apps/backup/src/test-support

FROM base AS runtime
# Upgrade the packages of the pinned base that have fixes released, then add the
# tools the backup needs: age (encryption) and the libraries pg_dump links against.
RUN apk upgrade --no-cache \
    && apk add --no-cache age tar lz4-libs zstd-libs libxml2 icu-libs krb5-libs libldap openssl
COPY --from=pgtools /usr/local/bin/pg_dump /usr/local/bin/pg_restore /usr/local/bin/
COPY --from=pgtools /usr/local/lib/libpq.so* /usr/local/lib/
# Fail the build now, not at 04:00, if a tool cannot start.
RUN pg_dump --version && pg_restore --version && age --version && tar --help >/dev/null 2>&1
# No package manager in the final image: nothing to install or update at runtime.
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
    /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg
ENV NODE_ENV=production
# The repo layout is kept under /app: Node resolves the @vigia/shared symlink
# to packages/shared/src.
COPY --from=prod-deps /app/node_modules /app/node_modules
COPY --from=prod-deps /app/apps/backup/node_modules /app/apps/backup/node_modules
COPY --from=prod-deps /app/packages/shared/node_modules /app/packages/shared/node_modules
COPY --from=prod-deps /app/packages/db/node_modules /app/packages/db/node_modules
COPY --from=prod-deps /app/package.json /app/package.json
COPY --from=source /app/apps/backup /app/apps/backup
COPY --from=source /app/packages/shared /app/packages/shared
COPY --from=source /app/packages/db /app/packages/db
# Files stay owned by root: the app user can read them but not change them.
LABEL org.opencontainers.image.source="https://github.com/ariinromeror/vigia"
LABEL org.opencontainers.image.description="Vigia backup (one-shot, started by systemd)"
USER node
# One-shot: systemd runs `docker run ... vigia-backup run` (or `restore-test`).
ENTRYPOINT ["node", "apps/backup/src/main.ts"]
CMD ["run"]
