<p align="center"><b>English</b> · <a href="README.es.md">Español</a></p>

# Vigía

**A dashboard that watches a home server, explains its errors in plain words and tells your phone when something is wrong, with no port open to the internet.**

Vigía runs on an old laptop (4 GB of RAM) that works as a home server. It shows a green, amber or red light, groups the errors into problems, explains each one with AI, and lets you restart an app with a code from your phone. Claude can propose a repair and the owner approves it with that code; **Claude cannot approve anything**. The first rule is security: nobody reaches it from the internet, only your own devices on a private network.

<p align="center">
  <a href="https://vigia.mimbri.com/?lang=en"><b>Try the live demo</b></a> (simulated data, nothing connects to a real server) ·
  <a href="docs/install.md">Install it</a> ·
  <a href="docs/seguridad/modelo-amenazas.md">Threat model</a> ·
  <a href="docs/adr">Decisions</a>
</p>

<p align="center">
  <a href="https://github.com/ariinromeror/vigia/actions/workflows/ci.yml"><img src="https://github.com/ariinromeror/vigia/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <img src="https://img.shields.io/badge/release-v2.0.0-4fb3c8" alt="Release v2.0.0">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="Strict TypeScript">
  <img src="https://img.shields.io/badge/PostgreSQL-18-316192?logo=postgresql&logoColor=white" alt="PostgreSQL 18">
  <img src="https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white" alt="Docker">
</p>

## What it looks like

Screenshots taken from the [public demo](https://vigia.mimbri.com/?lang=en), which uses simulated data.

| Home, desktop, light | A problem with its AI explanation, desktop, light |
|---|---|
| ![Home screen on desktop in light theme: all good, memory, disk and temperature](docs/img/readme/en-home-desktop-light.png) | ![Problem detail on desktop in light theme with the simple explanation](docs/img/readme/en-problem-desktop-light.png) |

| Home, phone, dark | A problem with its AI explanation, phone, dark |
|---|---|
| <img src="docs/img/readme/en-home-mobile-dark.png" alt="Home screen on a phone in dark theme" width="300"> | <img src="docs/img/readme/en-problem-mobile-dark.png" alt="Problem detail on a phone in dark theme with the simple explanation" width="300"> |

| The Repairer: what is waiting for your yes, desktop, light |
|---|
| ![Repairer screen on desktop in light theme: a restart waiting for approval and a problem left to repair](docs/img/readme/en-repairs-desktop-light.png) |

It works in English and Spanish, on phone and desktop, in light and dark.

## How it is built

```mermaid
flowchart LR
    I((Internet)) -. no open ports .-x C
    M[Your phone or computer<br>on the private network] -->|Tailscale| C[Caddy]
    K[Claude Code on the<br>owner's computer] -->|key that reads<br>and proposes| C
    subgraph S[The laptop]
      C --> A[API and web]
      A --> D[(PostgreSQL)]
      A ==>|signed requests| P[Gatekeeper]
      P -->|closed list| H[Host status,<br>Docker, journal]
      W[Worker] --> D
      B[Backup job] --> D
    end
    W -->|redacted text| G[Groq<br>AI explanations]
    W -->|alerts| F[Phone push]
    B -->|encrypted copies| R[(Cloudflare R2)]
```

The **gatekeeper** is the key piece. It is the only program that can look inside the machine, so it is tiny: a closed list of things it can do, and it refuses everything else. Every request to it is signed (HMAC), expires in 30 seconds and cannot be replayed. If someone stole the web session, they still could not give orders to the server: anything that changes it also needs a one-time code from the owner's phone, and every action goes to an append-only audit log. Signing in can be done with face or fingerprint (passkeys), and changes still ask for the code.

## Repair with Claude

On a computer, one click on a problem opens Claude Code with the problem number. Claude gets the report with its own key, which can read, leave notes and propose, but **cannot approve anything**. There are five closed repairs for the server: restart, stop or start an app, repeat the backup and free disk space. The owner approves one in the panel with the 6-digit code, and Vigía then watches for 7 days that the problem does not come back. How it works: [repairs](docs/adr/0020-repairs.md), [the key](docs/adr/0021-repairer-key.md) and [repairs that change the server](docs/adr/0022-server-repairs.md). Setup on your computer: [tools/reparar](tools/reparar/README.md).

## Key decisions

Each one has a short record (ADR) with the options that were rejected.

| Decision | Record |
|---|---|
| One TypeScript monorepo with a shared contract between all parts | [0001](docs/adr/0001-monorepo-typescript.md) |
| Caddy listens only on the Tailscale address; certificates need no inbound port | [0002](docs/adr/0002-caddy-host-network.md) |
| A separate gatekeeper is the only part that touches the host | [0003](docs/adr/0003-gatekeeper-host-access.md) |
| Web checks, and how free services that sleep are told apart from real outages | [0004](docs/adr/0004-render-checks.md) |
| The journal is read through a read-only systemd socket, with no code on the host | [0005](docs/adr/0005-journald-relay.md) |
| Errors are grouped into problems as they arrive, by a single writer | [0006](docs/adr/0006-problems-grouping.md) |
| Alerts go through a database outbox; the API holds no push key | [0007](docs/adr/0007-alerts-outbox.md) |
| Host facts come from a root timer; expiry and trends run in the worker | [0008](docs/adr/0008-host-facts-expiry-trends.md) |
| The audit log is append-only, enforced by a database role and a trigger | [0009](docs/adr/0009-audit-append-only.md) |
| What is sent to the AI provider and what never is (secrets are redacted first) | [0010](docs/adr/0010-ai-data-policy.md) |
| Nightly backups, encrypted with `age`, local and off-site | [0011](docs/adr/0011-backups.md) |
| A one-command installer, updates and rollback | [0012](docs/adr/0012-installer.md) |
| A public demo that is the same web app with a simulated network | [0013](docs/adr/0013-public-demo.md) |
| Releases pin the images by digest and carry an attestation | [0014](docs/adr/0014-release-integrity.md) |
| The panel's own pieces cannot be stopped from the panel: one list, checked twice | [0015](docs/adr/0015-panel-protection-list.md) |
| Each app describes itself with Docker labels, validated once | [0016](docs/adr/0016-app-card-labels.md) |
| Noise rules quiet repeated errors only after one approval, and never a critical one | [0017](docs/adr/0017-noise-rules.md) |
| Sign-in with face or fingerprint (passkeys), with the person always checked; changes still ask for the code | [0018](docs/adr/0018-passkeys.md) |
| "While you were away" keeps one clock per person, not per device | [0019](docs/adr/0019-last-visit.md) |
| A repair has a fixed set of states and is watched for 7 days before it counts as repaired | [0020](docs/adr/0020-repairs.md) |
| Claude gets its own key, stored only as a hash, that can never approve | [0021](docs/adr/0021-repairer-key.md) |
| The repairs that change the server are a closed list, and freeing space deletes nothing when in doubt | [0022](docs/adr/0022-server-repairs.md) |

## How it was protected

- [Server hardening log](docs/seguridad/blindaje.md): firewall, SSH keys only, private network lock, automatic updates, Lynis before and after.
- [Threat model](docs/seguridad/modelo-amenazas.md): one section per area, with what stops each threat, where to check it and the risk that is left, including what was **not** done.
- [External scan](docs/seguridad/escaneo-externo.md): **no result on record.** The author ran one from another network but did not keep the output, so nothing is claimed from it. The page says so, and lists what was checked from inside instead.
- [Supply chain](docs/seguridad/cadena-suministro.md): pinned versions, scanned images, releases pinned by digest with an attestation.
- An emergency sheet (phone lost, server stolen, leaked key…) exists and is kept private.

## Measured numbers

| | Result | Where it comes from |
|---|---|---|
| Memory of the whole stack | **302 MB** idle, **307 MB** at the highest peak (limit: 500 MB) | [consumption](docs/medicion/consumo.md) |
| CPU of the whole stack | **2 %** of the machine on average under load, **9 %** at the highest peak (limit: 10 %) | [consumption](docs/medicion/consumo.md) |
| Hardening score (Lynis) | from **60** to **70**, no warnings left | [hardening log](docs/seguridad/blindaje.md) |
| Hardening checks | **34 of 34** passed when the hardening ended; the two cable checks fail while the server runs on WiFi only | [hardening log](docs/seguridad/blindaje.md) |
| Automated tests | **2,852** unit and integration tests in 476 files, plus **153** shell tests for the installer | run on 2026-12-22 |
| Ports open to the internet | none on the server's side, checked from inside (firewall and listening sockets); no outside scan result is on record | [external scan](docs/seguridad/escaneo-externo.md) |

The memory and CPU figures were measured for 10 minutes on the real 4 GB laptop, once idle and once with simulated traffic. The page lists the limits of that method.

## Install it

You need a Linux server (Ubuntu or Debian), Docker and Tailscale. The guide takes one command and a short first-run wizard: [docs/install.md](docs/install.md).

Status: **v2.0.0**. It was closed before some of its own goals were met: it has not yet run seven days without noise, nobody other than the author has followed the install guide, and there is no demo video yet. [How v2 did against its goals](docs/v2-success-metrics.md).

## Tech stack

TypeScript (strict) on Node 26 · Fastify · React 19 and Vite · PostgreSQL 18 · pg-boss · Caddy · Tailscale · Docker Compose · Groq for the AI explanations · age and Cloudflare R2 for backups · Cloudflare Pages for the demo · Vitest, Playwright and bats for tests · GitHub Actions with Trivy, gitleaks and build attestations.

## Look inside

| Folder | What is there |
|---|---|
| [`apps/api`](apps/api) | The panel's server |
| [`apps/web`](apps/web) | The screens, and the demo entry |
| [`apps/gatekeeper`](apps/gatekeeper) | The only part that touches the host |
| [`apps/worker`](apps/worker) | Alerts, web checks, trends and the AI explanations |
| [`apps/backup`](apps/backup) | Encrypted backups |
| [`packages/shared`](packages/shared) | The shared contract, signing and secret redaction |
| [`infra`](infra) | Server hardening, installer and compose files |
| [`tools/reparar`](tools/reparar) | The Repairer's program and skill for the owner's computer |
| [`docs`](docs) | Decisions, security, measurements and the install guide |

<details>
<summary><b>Run the tests on your computer</b></summary>

You need Node 26 and pnpm.

```bash
pnpm install
pnpm typecheck
pnpm test
```

</details>

## Why not Grafana?

For just looking at charts, Grafana is better. Vigía exists to build something secure from end to end: separated permissions, measured resource use, and every decision explained.

---

Made by **Arin Romero**, learning on their own with AI as a tool · [GitHub](https://github.com/ariinromeror)
