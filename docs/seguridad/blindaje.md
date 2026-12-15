# Server hardening log

No secrets, IPs or usernames here (those live in `~/blindaje/local.env` on the server).
Scan from outside the house: `escaneo-externo.md`. What is protected and what is not: `modelo-amenazas.md`.

## Step 2 — Repo with gitleaks and SSH key

- Repo created. `.githooks/pre-commit` runs gitleaks on staged changes; a fake token commit was rejected.
- SSH key `ed25519` with passphrase on the workstation; public key installed on the server after comparing the host fingerprint on the server screen.
- `ssh homelab` works with no password prompt (key loaded in the agent). Template: `infra/blindaje/ssh-config.example`.
- Why: a key with a passphrase cannot be used if the file is stolen, and the key lets later steps disable password login.

## Step 3 — Baseline: connection checker, Lynis "before", name, closed lid

- `infra/blindaje/check-connection.sh` (run on the Mint, no sudo): key loaded (C1), connection (C2), remote user (C3), Tailscale address (C4, warning until Step 7), temperature (C5), battery (C6). Pure functions are covered by bats.
- `03-baseline.sh` on the server: Lynis audit, full upgrade (41 packages), hostname `homelab`, lid switch ignored, `consoleblank=60` in GRUB.
- **Lynis "before": hardening index 60.** One warning: PKGS-7392 (vulnerable packages; fixed by the full upgrade that ran right after the audit).
- Main suggestions (handled in later steps): no firewall (FIRE-4590, Step 10), SSH hardening (SSH-7408, Step 7), fail2ban (DEB-0880, Step 8), auditd/accounting (ACCT-*), login.defs password policy (AUTH-*), banners, USB storage, unused network protocols.
- Checklist group `L` before the script: L1 and L3 already PASS, L2 FAIL (screen never blanked).
- Why: measure first so the "after" score in Step 12 shows real progress; the lid setting lets the laptop run closed as a server.

## Step 4 — Hardened accounts and repo on GitHub

- Accounts that control the project: Google, GitHub, Cloudflare, Groq, Tailscale. Each one uses an authenticator app or passkey; none uses SMS as a second step. Recovery codes are on paper, kept at home.
- Google is the root (it recovers the others): passkey, authenticator app, Google prompt on the phone, backup codes regenerated, recovery info and signed-in devices reviewed, SMS removed as second step.
- Groq has no second step of its own: it is protected through its GitHub login. Tailscale was created by signing in with GitHub (not Google) because GitHub is also protected and changing later would mean a new network.
- GitHub keeps the email private (`noreply` address in commits) and blocks command line pushes that expose it. Old commits were rewritten with that address before the first push.
- Repo `vigia` is public. `main` allows no force pushes and no deletions. Secret scanning, push protection and Dependabot alerts are on. Pull requests are not required (single maintainer).
- Before publishing: `gitleaks` over the whole history found nothing; no home IPs, server user, personal email or phone appear in the repo.
- Why: an attacker who takes one of these accounts can reach the repo, the DNS or the private network; a code sent by SMS can be intercepted, an authenticator app or passkey cannot.

## Step 5 — Tailscale on server, Mint and phone, with rules

- Tailscale installed from the official repository (`05-tailscale.sh`, no `curl | sh`). Server joined with `--advertise-tags=tag:homelab --ssh=false`: tagged (its key does not expire) and Tailscale SSH off, so plain OpenSSH is used.
- Mint and phone joined with the same account. `ssh homelab` now goes through Tailscale (`HostName` is the Tailscale address, which does not depend on DNS).
- Access rules live in `infra/tailscale/policy.hujson` (the repo holds the official copy, pasted by hand in the console): only the people's own devices reach the server, only on 22 and 443; the server cannot open connections to other devices; Funnel is not allowed. The console `tests` block needs a real login, so it is added by hand in the console and never committed.
- Checklist group `T`: T1-T4 PASS on the server; T5 and T6 are MANUAL (rules saved in the console; key expiry on Mint and phone).
- DNS: the home router hands out a DNS in `100.x`, which clashes with Tailscale. Fixed on the Mint with fixed public resolvers. The server still gets the router DNS on wifi but resolves fine; its wifi is turned off in Step 8.
- Check: from the Mint, port 22 of the server opens and port 80 times out. SSH through the home network stays open as emergency exit until Step 7.
- Why: a private network means the server needs no open port to the internet, and the rules make a stolen phone or a rogue device reach only what it needs.

## Step 6 — Tailnet Lock

- Tailnet Lock turned on with the Mint and the server as the only trusted signing devices. Existing devices (including the phone) were signed at init; any new device now needs a signature from one of those two, even if the account is stolen.
- 3 disablement secrets were generated and written on paper (never in chat, repo or logs; `init` was run by hand with no log).
- Device approval in the console is NOT used: Tailscale does not allow it together with Tailnet Lock, and the lock already covers that risk. Alerts about new devices are left for Vigía (Block 5).
- Checklist: `T7` (lock enabled and this node is a trusted signer).
- Why: the account is the weak point of a private network; the lock moves trust from the account to two devices you hold.

## Step 7 — SSH

- SSH accepts only keys, only the admin user, no root, no forwarding, 3 tries and 30 s to log in (`/etc/ssh/sshd_config.d/10-vigia.conf`; the `10-` name is read before `50-cloud-init.conf`, and in SSH the first value wins).
- SSH listens only on the Tailscale address. Ubuntu starts SSH through `ssh.socket`, so the address is set there (`ssh.socket.d/10-vigia.conf`: empty `ListenStream=` clears the defaults, then the Tailscale address, plus `FreeBind=yes` so it also starts at boot before Tailscale has its address). `ListenAddress` alone is ignored under socket activation.
- Safety net: `07-ssh.sh` schedules an automatic rollback in 10 minutes; `07-confirm.sh` cancels it only after tests pass from a new session.
- Result: the home-network route (`homelab-lan`) no longer answers. The emergency exit is now the laptop keyboard (and the 10-minute rollback while changing things).
- Checks: group `S` (S1-S8) and `check-connection.sh --require-tailscale`, from now on always with that flag.
- Why: a stolen password or an open port on the home network no longer gives a way in; only a device on the private network with the key.

## Step 8 — System

- Automatic updates (`52vigia-unattended`, `20auto-upgrades`): security updates install by themselves; if a reboot is needed it happens at 04:30; old kernels are removed. Dry run passed.
- fail2ban guards SSH (`jail.d/10-vigia.conf`): 5 failed tries, 1 hour ban. SSH already needs a key, so this mostly cuts log noise and slows scanners.
- Services off: multipathd, open-iscsi/iscsid, apport, lxd-installer.socket (chosen by the owner; cups, avahi, ModemManager and bluetooth did not exist). Fewer services means fewer things to attack or patch.
- Network sysctl (`90-vigia-net.conf`): no ICMP redirects, no source routing, reverse-path filtering, martian logging, SYN cookies. `ip_forward` is left alone because Docker needs it.
- AppArmor was already on with enforced profiles; only checked (Y4).
- Checks: group `Y`. Y1-Y5 PASS after a reboot.
- PENDING: Y6 (wifi and Bluetooth blocked) and Y7 (route by cable). The server still leaves by wifi (`wlo1`), so the script skipped `rfkill` on purpose: blocking wifi would cut it off. Do it when the cable is connected (Step 10 or 11), then re-run `checklist.sh Y`.

## Step 9 — Docker

- Installed from Docker's official apt repository (key in `/etc/apt/keyrings/`), not the Ubuntu package: it gets security fixes straight from Docker.
- The admin user is NOT in the `docker` group. Anyone in that group can start a container that mounts the whole disk, so the group is the same as root without a password. Docker commands run with `sudo`.
- `daemon.json`: `"ip": "127.0.0.1"` means `-p 8080:80` publishes only on localhost. Reaching a service from outside needs an explicit address (Tailscale), on purpose. Logs are capped (10 MB × 3) so they cannot fill the 256 GB disk.
- Docker writes its own firewall rules and skips ufw/nftables rules for published ports. That is why the safe default is the bind address, not the firewall; Step 10 adds the firewall on top.
- Checks: group `D` (D1–D5) PASS. D5 starts a test container and checks the real listening address.

## Step 10 — Firewall

- `ufw`: incoming denied, outgoing allowed, routed denied; the only way in is the `tailscale0` interface. From the home network nothing answers.
- House isolation: the server may talk to the router only for DNS (53) and DHCP (67). Every other address of the home network (`LAN_CIDR`) and the IPv6 private range `fd00::/8` is denied outbound. If someone breaks into the server, they cannot reach the phones, TVs or PCs at home.
- Containers: Docker skips ufw for its own traffic, so the same rules live in the `DOCKER-USER` chain, written into `/etc/ufw/after.rules` (block between `vigia-docker-user` markers). They survive reboots and `ufw reload`.
- Safety net: the script schedules `ufw disable` in 10 minutes (`vigia-rollback-10`); `10-confirm.sh` cancels it only after a fresh SSH session passes.
- Side effect: Tailscale cannot use a direct path through the home network any more, so traffic may go through a relay. That is normal and still encrypted.
- Remaining risk: IPv6 link-local addresses (`fe80::`) are not blocked, because the router network needs them. Nothing listens on them.
- Checks: group `F` (F1–F6) PASS.

## Step 11 — Cable, physical and router

- **Cable (done):** `eno1` gets its address by DHCP from `/etc/netplan/60-vigia-cable.yaml` (a separate file, the installer file with the wifi is untouched). The default route now leaves by cable (metric 100) and `11-confirm.sh` turned wifi and Bluetooth off with `rfkill`. Checks Y6 and Y7 PASS. The script has a 10-minute rollback like the firewall.
- **Fix found on the way:** ufw re-applies `/etc/ufw/sysctl.conf` after `sysctl.d` and put `log_martians` back to 0, undoing Step 8 (Y5 FAIL). `11-ufw-sysctl.sh` sets it to 1 in the ufw file too. Y5 PASS.
- **Emergency sheet:** `emergencia.md` covers six cases (phone lost, server stolen, leaked key, account taken, unknown access warning, locked out), each as cut access / change keys / check.
- **Accepted risk: disk not encrypted.** Encryption would need someone to type a passphrase at every reboot, and the server must come back alone after a power cut. If the laptop is stolen, assume the disk is readable and follow case 2 of the emergency sheet.
- **PENDING (decided 2026-11-29, Arin is not at the server or router):** BIOS (B1–B3: admin password, no USB/network boot, Secure Boot) and router (R1–R7). They are in `CHECKLIST.md` as `MANUAL … PENDING`. Until then the server is protected by the firewall, Tailscale and SSH keys, but someone with physical access could boot from USB, and the router may still have UPnP or WPS on.

## Step 12 — Final check and Lynis "after"

- **Lynis "after": hardening index 70** (before: 60). **No warnings** (before: 1). 42 suggestions remain, all minor: SSH extras (SSH-7408), password policy and expiry (AUTH-*), separate `/home` and `/var` partitions (FILE-6310), GRUB password (BOOT-5122), login banners (BANN-*), audit tools (ACCT-*), purge old packages (PKGS-7346). Accepted for a single-user server behind Tailscale; the real exposure is closed by firewall, key-only SSH and no open ports.
- **Full checklist:** 34 PASS, 0 FAIL (`checklist.sh`, log `checklist.log`).
- **From home network:** top-100 TCP ports on the server's home IP: all filtered, none open (the full 65535 scan passed in Step 10; it was too slow to repeat). On the server, listening sockets are only loopback, the Tailscale address (SSH) and the local DNS resolver. `ping` from the server to the router fails, as the isolation rule intends.
- **`check-connection.sh --require-tailscale`:** C1–C6 PASS.
- **PENDING (decided 2026-11-29, Arin is not at the server):** lid closed 2 hours (P1), charger unplugged 5 minutes (P2), full reboot with lid closed (P3), plus BIOS B1–B3 and router R1–R7. P3 matters most: the cable network file (Step 11) was never tested across a reboot, and wifi is off, so a failure would need the keyboard. Block 1 is therefore closed **with these points open**.

## Panel, first deployment (Block 2 Step 11, 2026-12-01)

- **Memory at rest** (server up 1 day, nobody using the panel; read from each container's cgroup as `memory.current` minus `inactive_file`, the same figure `docker stats` shows): `vigia-api` 49 MiB of 256, `vigia-db` 29 MiB of 256, `vigia-caddy` 11 MiB of 64. **Total 89 MiB**, well under the 500 MB budget. `migrate` runs once per deployment and is not running.
- **Full checklist:** 34 PASS, 0 FAIL (same as Block 1 Step 12). The panel did not change the host hardening.
- **Session expiry:** covered by the automated tests (29 min alive, 31 min dead and row deleted, 12 h cap even when used every 20 min), green in CI. The 31-minute manual test on the real panel is left for the owner to do when convenient.
- **`db` capabilities** left as they are (`CHOWN`, `SETUID`, `SETGID`, `FOWNER`, `DAC_READ_SEARCH` on top of `cap_drop: ALL`): the official entrypoint starts as root and drops to `postgres`. Trimming them needs several restarts of the live database with `sudo`; not worth the risk for this step.
- **Dependabot alert 1** (moderate, esbuild <= 0.24.2): only inside `drizzle-kit` 0.31.11, a dev tool that never reaches the image (Trivy: 0 findings on the API image). The bug is in esbuild's dev server, which is not used. No stable `drizzle-kit` without it yet; revisit with `drizzle-kit` 1.0.
- **PENDING:** P4 (panel comes back by itself after a reboot) is done together with P3.

## Block 3 Step 10: gatekeeper, worker and disk health deployed (2026-12-11)

- **Deployed version:** `b6e1792` (api, caddy, gatekeeper, worker). All containers up, `api`, `db` and `gatekeeper` healthy. Secrets `VIGIA_GATEKEEPER_SECRET` and `VIGIA_DOCKER_GID` generated on the server by `infra/compose/add-gatekeeper-secrets.sh`, never shown.
- **Ports:** `ss -tlnH` shows only `:22` and `:443` on the Tailscale address plus local DNS. No new listener. `https://server.mimbri.com/api/internal/ingest/host` from the Mint: 404. `/api/health`: 200.
- **Disk health:** `smartmontools` installed, `vigia-smart.timer` active (every hour); `/var/lib/vigia/smart.json` written, `smart_status.passed` true.
- **Memory at rest** (3 samples, 1 min apart, `docker stats --no-stream`, MiB): caddy 10.7 / 10.7 / 10.4; api 45.5 / 46.2 / 46.8; worker 48.7 / 47.4 / 46.8; gatekeeper 38.6 / 38.8 / 37.2; db 51.7 / 54.3 / 51.6; test-app 1.7. **Total about 197 / 199 / 195 MiB**, under the 500 MB budget (Block 2: 89 MiB). Gatekeeper 38 MiB of 64, under the 60 MB target.
- **Full checklist:** 32 PASS, 2 FAIL (Y6 and Y7: the server runs on WiFi only, expected until the cable is back).

## Block 4 Step 8: errors and problems deployed (2026-12-12)

- **Deployed version:** `059d206` (api, caddy, gatekeeper, worker). The server was rebooted first (`reboot-required` was pending). All containers healthy; `ss -tlnH` shows only `:22` and `:443` on the Tailscale address plus local DNS: no new listener.
- **Provoked error:** `infra/compose/provoke-error.sh` started a throwaway Alpine container (no network, 16 MB). Ten similar lines ("payment failed for order N after N00 ms") became **one** problem with count 10; the first appearance was stored with the event time 09:02:19 and was in the database before the next check at about 09:03. After "mark as resolved" with a note, a second run reopened it (`reopen_count` 1, count went on to 20).
- **Failed SSH:** `ssh nadie@…` from the Mint became a `ssh-failed` problem (count 2: two journal lines per attempt).
- **Memory at rest** (5 samples, 1 min apart, `docker stats --no-stream`, MiB): caddy 10–11; api 49–55; worker 42–43; gatekeeper 43.5–44.6 (limit 64, target < 60); db 55–61; test-app 12. **Total about 215 MiB**, under 500 MB. CPU: all containers under 3 % except one db sample at 10 %; sum around 4 %.
- **Cleanup:** the Step 5 test with fake dates is green (5 tests). On the server there are 0 `error_events` older than 30 days (the data is only days old), so the 03:30 task had nothing to delete.
- **Full checklist:** 2 FAIL, both expected (Y6, Y7: the server runs on WiFi only). New rows W1–W3 PASS.
- **Noise found:** after the reboot the journal relay replays 10 minutes of boot messages (ACPI, kernel, `veth` not found) and each becomes a problem; the test app `whoami` writes its start line to stderr and shows as an error. Not fixed (nothing new mid-step); noted in `docs/IDEAS.md`.

## Block 5 Step 10 (part 1): phone alerts deployed (2026-12-12)

- **Deployed version:** `14e2aa9` (after `18dcb3e` and `6a525f5`). `reboot-required` was not pending. VAPID keys were generated once with `gen-vapid.sh` (never printed). All containers healthy; `ss -tlnH` shows only `:22` and `:443` on the Tailscale address plus local DNS: no new listener.
- **X1 PASS** `/run/vigia/host-facts.json` is `root:docker 640`. **X2 PASS** `vigia-host-facts.timer` active. **X3 PASS** `vigia-api-1` has no `VAPID_PRIVATE_KEY`; only the worker has it.
- **Memory at rest** (3 samples, 20 s apart, MiB): caddy 11; api 58; worker 51 (limit 128); gatekeeper 43 (limit 64); db 65. **Total about 240 MiB**, under 500. CPU sum about 3 %.
- **Phone:** test notification and a new-problem notification arrive on the iPhone (locked or not). Tapping a notification with the app closed opens the home page, not the target page (iOS opens the start page); with the app open it was changed to navigate by message (`vigia:navigate`), not confirmed on the phone yet.
- **Pending (Step 10 part 2):** power-loss and maintenance tests, tap destination with the app closed.

## Block 8 Step 7: container audit and job-ops hardening (2026-12-13)

- **job-ops** now runs with `infra/apps/job-ops/compose.override.yml`: image pinned by digest, `mem_limit` 768m, `cpus` 1.5, `pids_limit` 200, `cap_drop: ALL`, `no-new-privileges`, `read_only` with `/tmp` as tmpfs, log rotation, label `vigia.manageable`. All of them were tried one by one; the app stayed healthy and `http://<tailscale-ip>:3005/` answered 200. Not possible: non-root user (root-owned data, Codex session and Tectonic cache under `/root`): exception with reason in `infra/compose/audit-exceptions.txt`.
- **CPU limits** added to every service in `docker-compose.yml`. The deploy of that file waits for Step 8 (the new compose needs the `vigia-sample` image, which does not exist for the deployed version `9862861`); meanwhile the running containers got the same limits with `docker update --cpus`.
- **`infra/compose/audit-containers.sh`** (needs `jq`, installed on the server) output on the server:

```
FAIL/EXC lines only (all other checks ok):
EXC   job-ops                user (runs as root)
EXC   vigia-caddy-1          nosecopt (no-new-privileges missing)
EXC   vigia-db-1             user (runs as root)
audit-containers: all containers pass
```

- **Listening ports** (`ss -ltn`): `127.0.0.x:53`, `<tailscale-ip>:22`, `:443`, `:3005` and Tailscale internals. No `0.0.0.0` from Docker.
- **Memory now:** job-ops 300 MiB of 768; Vigía stack about 220 MiB.
