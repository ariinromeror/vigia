# ADR 0002: Caddy on the host network, bound to the Tailscale IP

## Status

Accepted, 2026-11-30.

## Context

The panel must be reachable only over Tailscale, with zero ports open to the internet.
Docker on the server publishes ports on `127.0.0.1` by default (`daemon.json`), and UFW does
not see ports that Docker publishes, so publishing is risky in general.

The obvious option, `ports: ["<tailscale-ip>:443:443"]`, has a failure mode at boot: if Docker
starts before Tailscale has its IP, the container fails to start because the address does not
exist yet, and Docker does not retry a failed port binding.

## Decision

- Caddy runs with `network_mode: host` and binds only to the Tailscale IP
  (`default_bind {$VIGIA_TS_IP}`). Nothing listens on `:80`; certificates come from the
  Cloudflare DNS challenge, so no inbound port is needed for them.
- If Tailscale is not up yet, Caddy exits and `restart: unless-stopped` retries it until the
  address exists.
- No container publishes ports. The API lives on the private bridge `vigia_net` at the fixed
  address `172.30.0.10`, and Caddy reaches it there. The API trusts `X-Forwarded-*` only from
  the bridge gateway `172.30.0.1`, which is where host-network traffic comes from.
- Caddy runs as a non-root user. Its binary carries the file capability
  `cap_net_bind_service` so it can bind 443. Linux ignores file capabilities when
  `no-new-privileges` is set, so Caddy is the only service without it. Its capability bounding
  set is only `NET_BIND_SERVICE` (`cap_drop: ALL`), so nothing more can be gained.

## Consequences

- The only listening socket on the host for the panel is `<tailscale-ip>:443`, checked with
  `ss -tlnH` in `status.sh`.
- Caddy shares the host network stack, so a Caddy compromise sees host interfaces. Mitigated by
  non-root, read-only root filesystem, a single capability and a 64 MB memory limit.
- The Tailscale IP is configuration (`/opt/vigia/.env`), never in the repo.
