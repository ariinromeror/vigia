# syntax=docker/dockerfile:1
# Caddy with the Cloudflare DNS plugin (DNS challenge, nothing on port 80).

FROM caddy:2.11.9-builder-alpine@sha256:9b3b78b3c3217d80a9c3b1ed0bef225f88a08b13b6ab49d2acb9c25236ce2d8b AS builder
# golang.org/x/net and klauspost/compress are raised to the releases that fix
# CVE-2026-78661, CVE-2026-97044, CVE-2026-97047 and CVE-2026-116591 (Trivy HIGH).
# The builder brings Go 1.27.5, which fixes CVE-2026-97044, 97047, 97048, 97049 and 97053.
RUN xcaddy build v2.11.9 \
    --with github.com/caddy-dns/cloudflare@v0.2.4 \
    --replace golang.org/x/net=golang.org/x/net@v0.64.0 \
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
