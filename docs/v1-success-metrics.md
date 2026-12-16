# v1 success metrics

How v1 did against the five goals set before it was built (section 16 of the [design](superpowers/specs/2026-11-29-panel-homelab-design.md)). Checked on 2026-12-15.

**v1 was closed on 2026-12-15 by the author's decision, before every goal was met.** The plan was to wait until 2027-01-10. What is missing is listed here as it is.

| Goal | Result | Met? |
|---|---|---|
| 1. No public ports, checked by a documented outside scan | None from inside. No outside scan result on record | **Partly** |
| 2. Whole stack under 500 MB | 243 MB idle, 264 MB at the peak under load | **Yes** |
| 3. Four weeks in a row with real apps, and one real incident detected and explained | Under 3 days since the count started. One real incident | **No** (the incident half is met) |
| 4. Tests and CI green, coverage at least 80 % where it matters | 1,774 of 1,774 tests pass; the five areas are between 87 % and 100 % | **Yes** |
| 5. The author can explain every part | 2 of 5 questions right, 3 partly | **Partly** |

## 1. No public ports

- From inside, on 2026-12-15: the server listens only on its Tailscale address, apart from Tailscale's own UDP port, and the firewall drops the rest.
- The author reports running a scan from another network, but the output was not kept. Nothing is claimed from it.
- Details and the commands to run: [external scan](seguridad/escaneo-externo.md).

## 2. Memory

Measured for 10 minutes on the real 4 GB server, idle and under simulated load: [consumption](medicion/consumo.md). That measurement is of `v1.0.0-rc.2`.

## 3. Four weeks in a row

The count starts on 2026-12-13. The panel stores one row per minute of server readings; a full day has 1,440. Read from the live database on 2026-12-15 at 19:47 UTC:

| Day (UTC) | Minutes stored | Note |
|---|---:|---|
| 2026-12-13 | 1,440 | complete |
| 2026-12-14 | 1,440 | complete |
| 2026-12-15 | 1,187 | day not over; no gaps up to 19:46 |

Four weeks end on 2027-01-10. One real app, `job-ops`, runs on the server next to the sample apps.

**The real incident.** It happened the day before the count started. On 2026-12-12 between 21:02 and 22:30 UTC, `job-ops` was blocked by LinkedIn for asking too often. Vigía grouped 27 repeats of `response status code 429 (blocked: use a proxy)` into one problem. The AI explanation, written on 2026-12-13 at 11:02 UTC, said that LinkedIn had blocked the address for exceeding the allowed number of requests and suggested a proxy.

**Found while checking this:** the table for per-app CPU and memory history is empty on the live server, because the gatekeeper's periodic report sends those two values blank. Because of that, in v1:

- the Apps screens show no CPU or memory for real containers (the demo does, with made-up numbers);
- the "panel uses too much memory" alert cannot fire;
- the weekly trends for app memory, CPU and errors have no data.

Server-wide readings, history and alerts are not affected. Not fixed in v1.

**Update (v2):** `job-ops` was removed from the server in block 1 of v2. It was the only real app, so the four-week count with real apps starts again when the author's repositories are deployed there. The figures above are left as they were read.

## 4. Tests and coverage

Full suite (`pnpm test:coverage`) on 2026-12-15: 335 files, 1,774 tests, 0 failed. CI was green on `main` at `31acb7b`, the commit of `v1.0.0`.

| Area | Lines | Functions | Branches | Statements |
|---|---:|---:|---:|---:|
| Gatekeeper (`apps/gatekeeper/src`) | 94.4 % | 91.4 % | 87.3 % | 93.9 % |
| Sign-in (`apps/api/src/auth`) | 98.0 % | 100 % | 90.3 % | 96.6 % |
| Security (`apps/api/src/security`) | 100 % | 100 % | 100 % | 100 % |
| First-run wizard (`apps/api/src/setup`) | 98.0 % | 100 % | 91.2 % | 95.0 % |
| Secret redaction for the AI (`packages/shared/src/redact`) | 100 % | 100 % | 93.8 % | 100 % |

## 5. The author can explain it

- Each step of blocks 1 to 10 has its section in the [learning notes](aprendizaje/APRENDIZAJE.md) (in Spanish).
- On 2026-12-15 the author answered five questions in the chat:

| Question | Answer |
|---|---|
| What the gatekeeper is and why only it can touch the server | Partly: described Tailscale instead |
| The path from an app error to the phone alert and the AI explanation | Partly: knew what the AI does, not the path |
| Why restarting an app needs a 6-digit code | Right |
| Why backups are off-site and encrypted | Right |
| Why the public demo is no danger to the server | Partly: knew the server is closed, not that the demo uses made-up data and never connects to it |

## Also missing

- **Nobody other than the author has followed the [install guide](install.md).** It was only tried on a clean virtual machine during development.
- **There is no demo video.** The [script](video/guion.md) is ready (in Spanish).
