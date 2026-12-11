# ADR 0004: Web checks and Render free services that sleep

## Status

Accepted, 2026-12-11.

## Context

Render free web services spin down after 15 minutes without inbound traffic and take about one
minute to wake up on the next request (https://render.com/docs/free). The docs only say that
browsers see a loading page while the service spins up. They document no status code, no header
and no body for non-browser clients, and no other signal for "asleep". The only sleep-specific
behaviour is that `/robots.txt` answers a fixed body while asleep and does not wake the service;
that is not a reliable status signal. The health-checks page covers platform probes only.

## Decision

No better signal exists in the docs, so the plan's signal stays: response time.

- `render` check: 2xx/3xx with `durationMs >= 10000` is `asleep` (it answered, but slowly: it was
  waking). Fast 2xx/3xx is `up`.
- Timeout, network error or any code >= 400 is `down`. A 5xx or 4xx is not treated as waking,
  because the docs do not say that waking returns one.
- `container` check: 2xx/3xx is `up` whatever the time; same `down` rule.
- Render timeout is 90 s (wake-up is about 60 s), default interval 1 h and minimum 10 min, so the
  panel does not keep the free service awake by itself and does not use up its free hours.
- Uptime counts `asleep` as up: the app works, it only needs a minute.

## Consequences

- A real wake-up that takes under 10 s is shown as `up` (harmless).
- A slow but healthy service (>= 10 s) is shown as `asleep` (acceptable for a free service).
- If Render documents a wake-up marker later, only `classify.ts` changes.
