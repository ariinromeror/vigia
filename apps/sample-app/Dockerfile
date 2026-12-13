# syntax=docker/dockerfile:1
# Build context is the repo root: docker build -f apps/sample-app/Dockerfile .
# One image, two programs: the sample app (default) and the traffic simulator
# (override the command: node tools/traffic-sim/src/main.ts <scenario>).
# Both have zero runtime dependencies, so nothing is installed.

FROM node:26.13.1-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5 AS base
WORKDIR /app

# Sources without tests: removed here so no layer keeps them.
FROM base AS source
COPY apps/sample-app/package.json apps/sample-app/
COPY apps/sample-app/src apps/sample-app/src
COPY tools/traffic-sim/package.json tools/traffic-sim/
COPY tools/traffic-sim/src tools/traffic-sim/src
RUN find apps/sample-app/src tools/traffic-sim/src -name '*.test.ts' -delete

FROM base AS runtime
# Upgrade the packages of the pinned base that have fixes released.
RUN apk upgrade --no-cache
# No package manager in the final image: nothing to install or update at runtime.
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
    /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg
ENV NODE_ENV=production
# Files stay owned by root: the app user can read them but not change them.
COPY --from=source /app/apps/sample-app /app/apps/sample-app
COPY --from=source /app/tools/traffic-sim /app/tools/traffic-sim
LABEL org.opencontainers.image.source="https://github.com/ariinromeror/vigia"
LABEL org.opencontainers.image.description="Vigia sample app and traffic simulator (demo target)"
USER node
EXPOSE 8080
CMD ["node", "apps/sample-app/src/main.ts"]
