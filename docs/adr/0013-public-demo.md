# ADR 0013: Public demo

Status: accepted (2026-12-15)

## Context

The portfolio needs a demo anyone can open. Vigia watches a real home server behind Tailscale, so the demo
must never reach it, show its data or weaken it.

## Decisions

- **Same web app, another entry.** `apps/web/src/demo/main-demo.tsx` draws the same `<App />` under a notice bar.
  The demo shows the real screens, not a copy that ages. The real build imports nothing from `src/demo/`.
- **One door to the network.** `apps/web/src/api/network.ts` is the only way out (requests, live socket, service
  worker). The demo entry swaps it for an in-memory simulator before drawing. Replacing `window.fetch` or using
  build aliases was rejected: both are invisible to whoever debugs.
- **Data shared with the e2e tests.** `src/demo/data/` feeds both. Dates are relative to now, addresses come from
  the documentation ranges (RFC 5737, RFC 3849) and app names are generic.
- **No login, service worker, manifest or push.** The demo starts signed in and any credentials work after signing
  out. State lives in memory and is lost on reload.
- **Locks, all run before publishing.**
  - `demo-build/check-demo-build.ts` looks for real data (Tailscale and private addresses, domains, names) and
    reports file, pattern and position, never the text found, because CI logs are public. `--extra` adds
    private patterns from a file outside the repository.
  - `demo-real-build.test.ts` builds the demo and checks that it holds the demo entry and not the real one.
  - `e2e/demo/` walks every screen and requires 0 requests to another origin, 0 to `/api/`, 0 WebSockets and
    0 service workers.
  - `_headers` sends a CSP with `connect-src 'self'`, so the browser blocks connections to any other origin.
- **Link preview.** The demo build alone adds the description, Open Graph and Twitter tags and emits
  `share.png`, which lives in `demo-build/` and not in `public/` (the real panel copies that folder). The
  preview is in Spanish only: the page is static and cannot answer different tags per link. The leak check
  allows exactly the demo's own host, `vigia.mimbri.com`; any other name under that domain still stops the
  publication.
- **Cloudflare Pages.** It serves custom headers and falls back to `index.html` for deep links. GitHub Pages was
  rejected because it cannot send headers, and so no CSP header.

## Consequences

- A new API route needs its simulated answer; otherwise the demo answers `DEMO_ROUTE_UNKNOWN` and its e2e fails.
- `vite preview` does not apply `_headers`: the CSP is only exercised in a browser once the site is published.
- Remaining risk: the demo shows what the interface looks like. That is already public in the repository.
