# syntax=docker/dockerfile:1
# Caddy with the Cloudflare DNS plugin (DNS challenge, nothing on port 80).

FROM caddy:2.11.9-builder-alpine@sha256:86e132d1d6db8850352b2dbc15f82a4cb25363ac305ee41e11405873e5931f37 AS builder
# golang.org/x/net and klauspost/compress are raised to the releases that fix
# CVE-2026-78661 and CVE-2026-116591 (Trivy HIGH).
RUN xcaddy build v2.11.9 \
    --with github.com/caddy-dns/cloudflare@v0.2.4 \
    --replace golang.org/x/net=golang.org/x/net@v0.62.0 \
    --replace github.com/klauspost/compress=github.com/klauspost/compress@v1.20.2

FROM caddy:2.11.9-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0
# The pinned base ships Alpine packages with fixes already released
# (busybox, openssl): upgrade them so the image scan stays clean.
RUN apk upgrade --no-cache
COPY --from=builder /usr/bin/caddy /usr/bin/caddy
# Lets the non-root user bind 443 (libcap is already in the official image).
RUN setcap cap_net_bind_service=+ep /usr/bin/caddy \
    && addgroup -S -g 10001 caddy \
    && adduser -S -D -H -u 10001 -G caddy caddy \
    && chown -R caddy:caddy /data /config
LABEL org.opencontainers.image.source="https://github.com/ariinromeror/vigia"
LABEL org.opencontainers.image.description="Vigía Caddy with Cloudflare DNS"
USER caddy
