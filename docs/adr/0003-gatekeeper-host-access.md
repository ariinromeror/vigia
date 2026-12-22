# ADR 0003: Gatekeeper, the only part that touches the host

## Status

Accepted, 2026-12-11. Updated by ADR 0015 (the panel's own containers can never be stopped) and ADR 0022 (more
operations in the closed list: reading logs once, repeating the backup and freeing space).

## Context

The panel needs host measurements (CPU, memory, disk, network, temperature, battery, SMART) and,
from block 6, control over Docker containers. The API and the web must never get that access
directly: the Docker socket is effectively root on the host, so whatever holds it is the most
sensitive piece of the stack. We want that piece as small and as boring as possible.

## Decision

- The gatekeeper is a separate container with its own tiny HTTP server built on `node:http`.
  No framework: the surface is one route (`POST /v1/ops/:op`), a framework would add
  dependencies (and their updates and vulnerabilities) for nothing. Its only dependency is
  `@vigia/shared` (signing and Zod schemas).
- The operations are a closed list in `@vigia/shared`: `getHostStatus`, `listApps`,
  `getAppMetrics`, `streamLogs`, `restartApp`, `stopApp`, `startApp`. The three actions now exist: they
  only touch containers that carry the `vigia.manageable` label. Anything else answers 404
  `GK_UNKNOWN_OP`.
- Every request is checked in this order: source IP is the API's (403), route and method (404),
  body size up to 16 KB (413), HMAC signature with a 30 s window and nonce (401), operation (404),
  Zod body (400). The nonce store lives in memory, so a restart empties it; `startedAtS` is
  rounded up, so a request captured before the restart is rejected as `before-start`.
- Host data is read from read-only bind mounts (`/proc`, `/sys`, `/` as `/host/proc`, `/host/sys`,
  `/host/root`, and the SMART file), never by running commands. Paths are configuration, so tests
  use fixtures.
- The process runs as a non-root user that belongs to the `docker` group (for the socket) and
  nothing else: read-only root filesystem, `cap_drop: ALL`, `no-new-privileges`, 64 MB memory
  limit, no published ports, listening only on the internal network `vigia_net`.
- Errors carry a code (`GatekeeperError`). Responses are generic; the detail (paths, causes)
  goes to the log only. Config errors name the variable and never its value.

## Consequences

- Accepted risk: the Docker socket gives a lot of power. A compromise of the gatekeeper is
  serious, so we keep it minimal, signed on every request, reachable only from the API's IP,
  and restricted later to containers labelled `vigia.manageable=true`.
- Read-only mounts mean the gatekeeper cannot change the host files it reads.
- After a gatekeeper restart, signed requests made in the previous seconds are refused; the API
  just signs a new one.
- With a single shared secret, anyone who has it and the API's IP can call the closed list; the
  secret lives only in `/opt/vigia/.env` (mode 600).
