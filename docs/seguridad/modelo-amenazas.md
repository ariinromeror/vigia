# Threat model

What can go wrong with Vigía and the server it runs on, what stops it, where you can check that, and what is left.
The repository is public, so this model assumes the attacker has read all of it. No secrets or real addresses here.

Final version for v1, 2026-12-15 (block 10, step 6). Every row was checked against the code, the live server or the
hardening log (`blindaje.md`) before it was written. Updated on 2026-12-16 (v2, block 1), when job-ops was removed
from the server. Updated for v2.0.0 on 2026-12-22: the open points and the rows that v2 changed were checked against
the code; what can only be seen on the server keeps its date. What was not done is said as it is.
On 2026-12-31 (v3, block 1) the installer, the network of the programs, their disk and the automatic Docker update
were attacked on the test machine: see [Installing programs](#installing-programs).

**How to read "Where to check":** paths are from the repository root; "live" means it was looked at on the running
server on 2026-12-15, unless the row gives another date.

## What is being protected

1. Control of the server (root, or the Docker socket, which is the same thing).
2. The other devices at home.
3. The secrets: panel password and second factor, AI key, DNS and backup tokens, signing keys.
4. The data: problems, notes and audit log, and their backups.

**Trusted:** the owner, their own devices, Tailscale, GitHub, Cloudflare, and the Ubuntu, Docker, Postgres, Node and
Caddy projects. **Out of scope:** someone with root on the server, and an attack aimed at those providers.

## Open points at a glance

These are the weak spots known today, worst first.

| Open point | Since | Section |
| --- | --- | --- |
| The disk is not encrypted: a stolen laptop can be read | Accepted, block 1 | [Physical theft](#physical-theft) |
| The home router was never hardened (UPnP, WPS, admin password, remote management) | Not done (R1–R7) | [Home network](#home-network-and-router) |
| No BIOS password, and Secure Boot is off | Password: decided against. Secure Boot: off, live | [Physical theft](#physical-theft) |
| Phone alerts for panel logins, SSH logins and failed SSH attempts are turned off; since v2 only a login from a new device still sends one | Owner's choice: too many alerts | [Access](#access-and-sessions) |
| A signed-in session can make the worker request internal addresses | Known since v1, not fixed | [Web checks](#web-checks) |
| The off-site copies' 30-day rule and deletion lock were never confirmed | Block 8 | [Backups](#backups-and-data-loss) |
| Whoever takes over the panel can keep the installer busy, so that nobody else gets an answer from it, not even to close what is public | v3 block 1, measured. Nothing is public yet | [Installing programs](#installing-programs) |
| Whoever takes over the panel can guess the installer's code slowly: about 1 chance in 700 a day | v3 block 1, accepted for now | [Installing programs](#installing-programs) |

## Internet and network

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| Someone on the internet scans the home address | The server listens only on its Tailscale address; the firewall drops everything that does not come in through `tailscale0`. | `infra/blindaje/10-firewall.sh`; live `ss -tulpn` and firewall rules read over SSH on 2026-12-15. No result of a scan from outside the house is on record, see `docs/seguridad/escaneo-externo.md` | The router itself, see below. |
| The same over IPv6, which skips the router's address translation | The firewall's IPv6 input policy is also "drop", with the same single exception. The server has no public IPv6 address or route today. | Live `nft list ruleset`, `ip -6 addr` | If the provider turns IPv6 on, the firewall is the only barrier. Repeat the scan then. |
| Docker opens a port behind the firewall's back | Vigía's services publish no ports. Docker's default bind address is `127.0.0.1`. Every container is checked for `0.0.0.0`. | `infra/compose/docker-compose.yml`; `infra/blindaje/09-docker.sh`; `infra/compose/audit-containers.sh` (live: all pass) | A future container published on purpose on every address. |
| The one port that does listen everywhere (Tailscale, UDP 41641) is attacked | It only answers WireGuard peers with a known key. | Live `ss -tulpn` | A flaw in Tailscale itself. Its updates are not part of the automatic security updates. |
| A new or stolen device joins the private network | Tailnet Lock: a new device needs a signature from the workstation or the server, even if the Tailscale account is stolen. | `blindaje.md` step 6; live `tailscale lock status` | Whoever holds one of those two machines can sign. |
| A device on the private network reaches more than it should | Access rules only allow chosen ports on the server, and the server cannot start connections to the others. Funnel is not allowed. | `infra/tailscale/policy.hujson`; live packet filter (2026-12-16: only 22 and 443, as in the repository copy) | The console is edited by hand: nothing warns if it drifts from the repository copy. |

## Home network and router

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| Someone gets into the home Wi-Fi | The server answers nothing from the home network; the panel is HTTPS inside an encrypted tunnel. | `blindaje.md` steps 7, 10 and 12 | They can disturb the connection, not read it. |
| Someone who broke into the server jumps to phones, TVs or PCs | The server and its containers cannot talk to the home network, except the router for DNS and DHCP. | `infra/blindaje/10-firewall.sh` (`ufw` and `DOCKER-USER`); live counters show dropped packets | Link-local IPv6 (`fe80::`) is not blocked. Root on the server could remove the rules. |
| A device at home opens a port on the router by itself (UPnP), or the router is attacked | **Nothing done by this project.** The router checks R1–R7 (admin password, UPnP, WPS, port forwards, DMZ, remote management, guest network) are **not done**: the printed password does not open its panel. | `infra/blindaje/CHECKLIST.md`, group R | The server does not trust the router, so it stays closed. The other devices at home are not covered. |
| The home connection answers with a false certificate | It happened: two addresses of the backup storage got one. TLS refused it, and the upload is pinned to a good address. | `infra/compose/docker-compose.yml` (`extra_hosts` in `backup`) | The cause was not found. If the pinned address changes, the copy stays on the server and is marked `local_only`. |

## Access and sessions

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| Guessing the panel password | Argon2id; the second factor is mandatory; from the 5th failure the account locks, doubling up to 60 minutes; 10 tries a minute per address. Unknown users take the same time. | `apps/api/src/auth/{login,lockout,password,routes}.ts` | Someone on the private network can lock the owner out for up to an hour at a time. |
| The password is stolen | It is useless without the 6-digit code, and each code works once. | `apps/api/src/auth/totp.ts` (`totpLastStep`) | A fake page could relay password and code live, but it cannot use a passkey: the key only answers for the real address. |
| A session is stolen | Cookie `HttpOnly`, `Secure`, `SameSite=Strict`; only its hash is stored; a password session dies after 30 idle minutes or 12 hours, and what a screen reloads by itself does not renew it. "Close all sessions" (needs the code) ends every other one at once, live sockets included. | `apps/api/src/auth/{routes,sessions,close-sessions,session-hook}.ts` | Until then the thief reads everything and can change rules, notes and web checks. |
| A phone is stolen while unlocked | A passkey session lasts 90 days, but restarting, stopping, starting, approving rules and changing keys still ask for the 6-digit code. Removing the device in the panel, or "Close all sessions", cuts it at once. | `apps/api/src/auth/passkeys/passkey-routes.ts`; `apps/api/src/auth/close-sessions-route.ts` | Until it is removed the thief can read everything the owner can read. |
| A stolen session restarts apps, approves a repair or a noise rule, creates a repairer key or changes the AI key | Each needs a fresh code; 5 wrong codes in 10 minutes lock all of them for 15 minutes. | `apps/api/src/actions/{run-action,code-lock}.ts`; `apps/api/src/repairs/proposals/approve.ts`; `apps/api/src/repairs/key/key-routes.ts`; `apps/api/src/noise/confirm-noise-code.ts`; `apps/api/src/connections/confirm-code.ts` | The lock lives in memory: restarting the API clears it. |
| Another website acts through the owner's browser | Origin check, a token per session, strict cookies, and an origin check on the live socket. A strict CSP and `frame-ancestors 'none'`. | `apps/api/src/security/{csrf,headers}.ts`; `apps/api/src/live/live-route.ts` | Nothing known. |
| Somebody gets in and nobody notices | Rules for panel and SSH logins, repeated failures, a new device signing in (panel or SSH) and new Tailscale devices; every login is in the audit log. | `packages/shared/src/alerts/rules.ts`; `apps/api/src/auth/login-alerts.ts` | **The alerts for panel logins, SSH logins and failed SSH attempts are turned off on the live panel** (the general switch is on), so today these are only visible by opening it. The new-device alert is separate and on by default. |
| Somebody hides their tracks | The audit log cannot be edited or emptied: limited database role plus a trigger. If the request cannot be logged, the action does not run. | ADR 0009; `packages/db/src/roles/ensure-api-role.ts`; `apps/api/src/actions/run-action.ts` | A database superuser can remove the trigger. |
| SSH is attacked | Keys only, one user, no root, 3 tries, and only on the Tailscale address; fail2ban on top. | `infra/blindaje/{07-ssh,08-system}.sh`; live `sshd -T` | Whoever has the unlocked workstation has the key. Its passphrase protects only the file. |

## API and gatekeeper

The gatekeeper is the only part of Vigía that touches Docker and the host. Design: ADR 0003.

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| A flaw in the API lets someone run things on the server | The API has no Docker socket and no host folders. It can only ask for eleven fixed operations, none of which runs a command of the caller's choosing. | `packages/shared/src/gatekeeper-ops.ts`; `docker-compose.yml` | Whoever controls the API can read every container's log and skip the 6-digit code, because the API is what checks it. That includes starting a backup and deleting images nobody uses. |
| It stops, starts or restarts something important | The gatekeeper only touches containers labelled `vigia.manageable`. | `apps/gatekeeper/src/docker/app-actions.ts` | Labelled apps can be stopped. |
| Freeing disk space deletes something that is needed | Only images are removed, never forced; those in use or named by the installed or previous version stay, and if the host cannot say which they are, nothing of Vigía's is deleted. | ADR 0022; `apps/gatekeeper/src/docker/free-space-plan.ts`; `infra/host/repairs/` | A deleted image of another app has to be downloaded or built again. |
| Someone asks to stop a piece of the panel (API, worker, gatekeeper, database, Caddy), by name, by container id, or because it got the label by mistake | One fixed list, checked twice: the API by the name it was asked for, the gatekeeper by the real container (name and Compose labels). The list wins over the label. | ADR 0015; `packages/shared/src/panel-containers.ts`; `apps/gatekeeper/src/docker/panel-guard.ts`; tests in `run-action.test.ts`, `app-actions.test.ts` and `panel-guard.test.ts` | A new service must be added to the list by hand. Whoever has root on the server can still stop anything. |
| Another container pretends to be the API, or repeats an old request | Source address, HMAC signature, 30-second window and single-use number, in that order, with a 16 KB limit. | `apps/gatekeeper/src/server/http-server.ts`; `packages/shared/src/signing/verify.ts` | One shared secret for both directions. The traffic is signed but not encrypted inside the Docker network. |
| Someone sends false measurements from outside | Caddy answers 404 to `/api/internal/*` (live: 404), and the API asks for the same signature. | `infra/compose/Caddyfile`; `apps/api/src/ingest/signed-guard.ts` | No rate limit on those routes (`docs/IDEAS.md`). |
| The gatekeeper itself is taken over | Small: no framework, one route, one internal dependency, non-root, no published port. | `apps/gatekeeper/src/server/` | **Equal to root on the server.** The socket has no filter in front, and it can read the host's disk as far as its user allows. |

## Containers and host

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| A container is broken into and tries to get out | Read-only files, no capabilities, no new privileges, non-root, memory and CPU limits. Audited live: all pass, with written exceptions. | `infra/compose/audit-containers.sh`, `audit-exceptions.txt` | Exceptions: the Postgres entrypoint starts as root and drops; Caddy lacks `no-new-privileges`. A kernel flaw breaks any container. |
| One container attacks another | The database asks for a password. | Live `docker network inspect`; `docker-compose.yml` | Vigía's services and the sample app share one network, so any of them can knock on the database and the API. |
| Old software with known flaws | Security updates install themselves, with a restart at 04:30 if needed; the panel shows pending ones. | `infra/blindaje/08-system.sh`; `infra/host/facts/` | On a server prepared to install programs, Docker updates itself every night inside the same major version (Docker, containerd and Compose; a bigger jump waits for the owner) and goes back if a container does not return (`infra/host/programs/docker-update.sh`); Tailscale is **not** updated by itself. Images are updated by hand with `vigia update`. |
| The admin user becomes root without a password | The user is not in the `docker` or `lxd` group; `sudo` asks for a password. | `infra/blindaje/09-docker.sh`; live `id` | The user is not in the `lxd` group either (it would equal root with LXD). |

## Accounts

Second factors were reviewed by hand in block 1 (`blindaje.md` step 4). They cannot be checked from the code.

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| Google is stolen (it recovers the others) | Passkey and authenticator app, no SMS, backup codes on paper. | `blindaje.md` step 4 | Whoever has the unlocked phone has most second factors. |
| GitHub is stolen (it also opens Tailscale and Groq) | Authenticator app or passkey, no SMS. `main` refuses force pushes and deletion. Tailnet Lock still stops new devices. | `blindaje.md` steps 4 and 6; GitHub settings, read live | The thief could publish a malicious release. Pull requests are not required (one maintainer). |
| Cloudflare or its DNS token is stolen | Second factor on the account. The token only edits the DNS of one zone and expires; it is in a root-only file and is only given to Caddy. | `docker-compose.yml`; live: `.env` is `600 root` | With it someone can change the domain's DNS and obtain certificates for it. They still do not reach the server. |
| A fake e-mail asks for a login | Passkeys do not work on false sites. | `blindaje.md` step 4 | Codes from an app can still be typed into a false site. |
| The outside watchdog (Healthchecks.io) is taken over | It only receives a "still alive" signal. | `apps/worker/src/heartbeat/` | No second factor was set when it was created. The worst case is a missed "server is down" e-mail. |

## Physical theft

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| The server laptop is stolen | An emergency sheet (kept out of the repository) says what to revoke and in which order. Copies exist outside the house. | `blindaje.md` step 11 | **The disk is not encrypted** (accepted: it must start alone after a power cut). Assume every secret on it is read, including the key that protects the AI key. |
| Someone starts it from a USB stick | **Nothing.** The BIOS password was decided against (home laptop, unencrypted disk, risk of losing the password). Secure Boot is off. | Live `mokutil --sb-state`: disabled | Anyone with minutes alone with the laptop can read or change it. |
| The phone is stolen | Its own lock. The device can be removed from Tailscale. Actions still need a code. | Emergency sheet | The codes live on the same phone. Unlocked, it is the panel and the second factor together. |

## Public DNS

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| The panel's public name shows the server's Tailscale address | That range is not routed on the internet: the address alone opens nothing. | Live DNS answer | Accepted. It tells the world a panel exists. |
| Certificates list the name in public logs | The same: knowing the name does not give access. | `docs/install.md`, step 3 warns about it | With Tailscale certificates, the private network's name becomes public. |

## Wizard and installer

Design: ADR 0012.

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| Someone on the private network finishes the first-run wizard before the owner | It answers only to Tailscale addresses and asks for a code shown in the server's terminal: one use, 24 hours, burnt after 10 wrong tries. Only its hash is stored. | `apps/api/src/setup/` | Whoever reads that terminal. |
| The wizard is opened again later | Once there is a user it answers `SETUP_ALREADY_DONE`. | `apps/api/src/setup/setup-guard.ts` | Nothing known. |
| The installer leaves secrets in sight | They are generated on the machine, saved in a `600` file, and only their names are printed. | `infra/install/lib/secrets.sh` | Root can read the file. The backup key is shown once on screen, on purpose. |
| The installer runs on a badly protected server | It warns about SSH passwords, root login, no firewall, no updates and open containers. | `infra/install/lib/hardening.sh` | It only warns. The hardening in `blindaje.md` is not part of the installer. |
| A failed update breaks the panel | Images are downloaded first, the database is dumped, and it goes back by itself. | `infra/install/lib/{update,rollback}.sh` | During an update there is an unencrypted dump, readable by root only. Going back after a real database change was never rehearsed. |

## Installing programs

Design: ADR 0023 (network) and ADR 0024 (installer). Attacked on 2026-12-31 on the test machine, as somebody who already
controls the API and can write anything in the installer's socket. No job installs anything yet: a request that passes
everything is answered `NOT_READY`.

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| I1 Whoever takes over the API installs something | The installer has its own 6-digit code. Its key is in a root-only folder that neither the API nor the gatekeeper can read. A code works once; a try is counted before comparing, so killing the job gains nothing; 5 wrong ones lock it for 15 minutes, also after a restart or with the clock moved back. | `apps/installer/src/code/check-code.test.ts` | **The gatekeeper talks to Docker, so whoever runs code inside it is already root and needs no code.** This wall is for the API alone. If the owner types a code while the API is taken over, it can be spent on another job of the list. |
| I2 The code is guessed by insisting | 5 tries every 15 minutes, and each lock opens a problem. | `check-code.test.ts`; `INSTALLER_CODE_LOCKED` in the journal | 480 tries a day with three codes valid at any moment: about 1 in 700 a day, 4 in 10 after a year. Whoever controls the API could hide the problem. |
| I3 An odd request does something unforeseen | 16 KB at most, 10 seconds to send it, a closed schema with seven jobs. A repeated field counts as the last one; unknown fields, `__proto__`, line breaks and paths are refused. | `apps/installer/src/request/*.test.ts` | Nothing known. |
| I4 The installer is kept busy | A silent caller is dropped after 10 seconds. A thousand connections at once do not bring the socket down, and it answered again 15 seconds later. | `infra/install/tests/programs-installer.bats` | **Whoever keeps connecting shuts everybody else out for as long as they like**, `close-public` included. The panel's own button goes through the API anyway, so with the API taken over the way to close is on the server, over SSH. |
| I5 Somebody else's program, or an altered one, is installed | The owner is checked by number. The signature must come from that repository, Vigía's delivery workflow, `main`, a GitHub machine and an allowed trigger, for that exact digest. A pull request, a copy of Vigía or `pull_request_target` do not pass. An expired certificate only counts with the time of the public log. | `apps/installer/src/attestation/*.test.ts` | Whoever controls the owner's GitHub account can sign. Nothing is installed without the owner's code. |
| I6 The registry lies, is slow or the network is cut | Everything is checked by digest and against Sigstore's roots. Without an answer it refuses by name in under a minute. Only the first 20 attestations are read. | `check-delivery.test.ts`, `registry-client.test.ts` | Nothing is installed while it lasts. |
| I7 A program reaches Vigía, the server, the house, Tailscale or another program | A firewall table of its own, before all the others. Tried from inside: every address of the server, broadcast, IPv6, other networks and borrowed addresses. | `infra/host/programs/programs.nft`; `tools/vm/firewall-probe.sh` | Two containers of the same program see each other. A program allowed to use the internet can send its own data out. |
| I8 A closed program gets data out by asking for names | On an `--internal` network Docker does not pass names on. | `firewall-probe.sh` (`dns-name`) | **Without `--internal`, or in an open network without its own name servers, Docker asks from the server itself and the table never sees it.** Block 3, which creates the networks, must set both. |
| I9 A wall or the disk disappears | Before each job the loaded tables are compared with the file and the mount is checked. One rule more or less, or the disk mounted without `noexec`, and it refuses. | `programs-firewall.bats`, `programs-disk.bats` | Looked at only when there is a job, until the watch of block 4. |
| I10 Programs fill the disk | Their databases have a 40 GB volume of their own. With 10 GB or less free on the main disk nothing is installed. | `infra/host/programs/disk.sh`; `run-job.test.ts` | Images and logs still go to the main disk. |
| I11 The nightly Docker update breaks the server or stops without notice | A major version of Docker, containerd or Compose waits for the owner. Without network it says so. With a full disk it failed, went back and no container was restarted. | `programs-docker-update.bats` | While a major version waits, Docker gets no other update either: it warns every night. |
| I12 The key or a code is left somewhere | The request travels through a pipe, never in arguments or files. The enrolment image is only in memory and Docker keeps no log of it. Searched in the journal, Docker's files and `inspect`, `ps`, process environments, `/var/lib/vigia`, `/var/log` and `/tmp`: 0 matches. | `programs-installer.bats`, `programs-code.bats` | Root can read the key. The owner's phone has it. |
| I13 The enrolment and a job write the state of the code at once | One lock for both: whoever comes second waits. | `programs-code.bats`, `programs-installer.bats` | Nothing known. |

## Backups and data loss

Design: ADR 0011.

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| The disk dies or the laptop disappears | A nightly copy on the server (14 days) and another at Cloudflare R2. Last one: 2026-12-15, off-site, ok. | `infra/host/vigia-backup.timer`; live `backup_runs` | Up to a day of data. |
| Someone reads a copy | It is encrypted before it leaves, and the server only has the public key. | `apps/backup/`; ADR 0011 | Losing the private key loses every copy. |
| The copies do not work when needed | A restore test: one passed on 2026-12-13. A reminder after 35 days. | Live `restore_tests` | One good test so far. |
| Whoever controls the server deletes the off-site copies | The token only reaches that bucket. A deletion lock is part of the design. | ADR 0011 | **The lock and the 30-day rule were never confirmed in Cloudflare.** Assume the token can delete. It has not been rotated since it was created. |

## Supply chain

Detail and decisions: `cadena-suministro.md` and ADR 0014.

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| A poisoned npm package | Lockfile, audit on every CI run, Dependabot. Containers limit what it could do. | `.github/workflows/ci.yml`; `pnpm-lock.yaml` | A new malicious version that nobody has reported yet. |
| An image or a CI action is swapped | Third-party images by digest, actions by commit, CI tools by checksum, own images by digest in a release. | `.github/workflows/`; `infra/install/make-bundle.sh` | The first install still makes two keys with images named by tag. Wrangler's own dependencies are not pinned. |
| A release is altered | `SHA256SUMS` and a GitHub attestation of where it was built. | ADR 0014; `.github/workflows/release.yml` | The installer only checks the sums, which come from the same place. The attestation is optional, and does not help if GitHub is taken over. |
| A secret reaches the public repository | gitleaks before each commit and over the whole history in CI; GitHub's push protection. | `.githooks/pre-commit`; `ci.yml`; GitHub settings, read live | Secrets with an unknown shape. The server's Tailscale address and the panel's name were written in older files: they have been replaced, but stay in the git history (low risk, see [Public DNS](#public-dns)). |

## AI

Reviewed with the provider's terms of 2026-12-12: ADR 0010.

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| Data goes to a third party (Groq, optionally Anthropic) | Only title, short sample and subject leave, after `redactSecrets`. Notes never leave. | `apps/worker/src/ai/build-prompt.ts` | Groq says it keeps no inference data by default, but up to 30 days of logs for faults or abuse unless Zero Data Retention is on. Kept data sits in the US. |
| A secret in a log reaches the provider | A redactor with one test per pattern; unknown long tokens are cut. | `packages/shared/src/redact/` | A secret with a short, common shape. |
| Prompt injection through a log line ("ignore your instructions") | Logs go in a marked block; no tools; the answer is validated, cut to 1500 characters and shown as text. | `apps/worker/src/ai/{build-prompt,parse-output}.ts` | The AI can only write words, but they can be wrong or misleading. |
| The AI key leaks | Stored encrypted; only the last 4 characters are shown; changing it needs a code and is audited. | `packages/shared/src/crypto/`; `apps/api/src/connections/` | The key that decrypts it is on the same unencrypted disk. |
| Surprise spending | Per-minute and per-day limits on Groq; 5 EUR a month on Claude. | `apps/worker/src/ai/quota.ts` | Prices are written in the code and can go out of date. |
| The AI fails | The problem just stays "without explanation"; nothing else stops. | `apps/worker/src/ai/jobs/explain-job.ts` | None. |
| A provider changes its terms | ADR 0010 says to read them again and, if worse, switch it off. | ADR 0010 | It depends on someone remembering. |

## Public demo

Design: ADR 0013.

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| The demo is a way into the real server | It is static files at Cloudflare with made-up data. The browser is told to connect to nothing else (`connect-src 'self'`, live), and tests demand zero outside requests. | `apps/web/src/demo/`; `e2e/demo/` | Nothing known. |
| Real data slips into it | The build is searched for real addresses, names and domains before publishing. | `apps/web/demo-build/check-demo-build.ts` | Data with a shape nobody listed. |
| The link preview puts the demo's full address and an image on the page | Only the demo build adds the tags and the image. The leak search lets through that one host and no other name of the domain. | `apps/web/demo-build/{share-tags,leak-patterns}.ts`; `leak-patterns.test.ts`; `e2e/demo/demo-share.spec.ts` | The search cannot read text inside a picture: the image was looked at by hand. |
| The token that publishes it is stolen | It only edits Pages and is only given to `main`. | `.github/workflows/demo.yml`; `cadena-suministro.md` | Someone could put a false page on the demo's address. The token does not expire. |

## Web checks

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| A check is pointed at an internal address to look around (SSRF) | Creating one needs a session and leaves an audit line. Only `GET`, only http or https, at most 3 redirects. The page is never read: only status, time and error are kept. The home network is blocked by the firewall. | `apps/api/src/checks/checks-routes.ts`; `apps/worker/src/checks/run-check.ts`; `infra/blindaje/10-firewall.sh` | **The address is not validated and no code is asked.** A stolen session can learn which internal services answer, and send a `GET` to them. Noted in `docs/IDEAS.md`. |

## Repairer key

Design: ADR 0021. The key lets Claude, on the owner's computer, read reports and leave proposals. It cannot approve.

| Threat | What stops it | Where to check | What is left |
| --- | --- | --- | --- |
| A1 A program on the owner's computer reads the key | The file is `600`, outside the repos. The key only reads reports, leaves notes and proposals and reports a code fix as applied: it does not approve, restart or change settings. Revoking in Settings kills it at once. | `apps/api/src/repairs/key/key-store.test.ts` (`revoked key stops at once`); `apps/api/src/repairs/route-sweep.test.ts` | Until revoked, that program can read reports. It can also mark a problem as resolved, without a code, by saying a fix was applied; the problem reopens if it happens again within the 7-day watch. |
| A2 The key ends up in the repo, the chat or a log | It arrives through the clipboard and the program never prints it. The API does not log the `Authorization` header. The audit keeps only the prefix. `gitleaks` has a rule for `vgr_`. | `key-routes.test.ts`; `.gitleaks.toml` | A key pasted by hand into a place nobody scans. |
| A3 Use from outside the private network | Caddy listens only on Tailscale and the API checks the client address (step 6). | step 6 tests | Nothing known. |
| A4 Use from another container | Without Caddy the address is the container's, which is not in the private range, and containers cannot fake it (no `NET_RAW`). | step 6 tests | Nothing known. |
| A5 Guessing the key | 256 random bits. 20 failures in 10 minutes block the address for 15 minutes (step 6). | `key-format.test.ts`; step 6 tests | Nothing known. |
| A6 The key works where it should not, or the session works at the repairer door | The key is read only under `/api/repairer/`, and there the cookie is not read. A test walks all routes both ways. | step 6 sweep | Grows with every new route. |
| A7 A trap line in a log (Claude obeys it) | Data goes between marks with a random number that the text cannot close. The skill forbids obeying data. The real defence: the key cannot approve, the list is closed, the server only changes with the owner's code. | steps 4, 11, 12 | The terminal opens in automatic mode; the skill never runs commands that come from a report, and nothing is applied without the owner's yes. |
| A8 Approving twice, or something old | The proposal is taken with one statement; it expires after 24 hours; if the app changed, a new one is asked for. | step 7 tests | Nothing known. |
| A9 Going outside the list | Closed enumeration in Zod and in the database. Panel containers never. The gatekeeper checks `vigia.manageable`. Freeing space never forces and deletes nothing if it does not know what to protect. | steps 7 and 8 tests | Nothing known. |
| A10 System sockets as a way to root | They read nothing they are sent, do one fixed thing, and only the `docker` group opens them (it can already do everything in Docker). One connection at a time with a time limit. | step 8 tests | Nothing known. |
| A11 Filling the database with notes or proposals | Size limits, 60 requests a minute, one waiting proposal per repair, 50 notes per repair. | steps 6 and 7 tests | Nothing known. |
| A12 Secrets inside the report | All outside text goes through `redactSecrets`; a test uses known secrets. The owner's private note on a problem is not part of the report. | `apps/api/src/repairs/report/` | A secret with a shape nobody listed. What Claude reads is processed by Anthropic. |
| A13 CSRF on the repairer door | The key travels in a header the browser does not add by itself. There are no CORS headers, so another site cannot read the answer. | step 6 tests | Nothing known. |
