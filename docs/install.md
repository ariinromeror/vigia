# Installing Vigia

Vigia is a panel for watching one home server. It is reachable only from your own Tailscale network:
nothing is opened to the internet. This guide installs it with one command, opens the first-run
wizard and ends with a green status light.

## What you need

| Item | Detail |
|------|--------|
| Server | Ubuntu Server LTS (22.04, 24.04, 26.04) or Debian 12 or 13, 64-bit (amd64) |
| Memory and disk | 2 GB of RAM (4 GB recommended), 10 GB free for Docker (20 GB recommended) |
| Docker | Docker Engine 24 or newer and Docker Compose v2.24 or newer, running |
| Tailscale | Installed on the server, signed in, with an IPv4 address |
| Tailscale HTTPS | "HTTPS Certificates" turned on for your tailnet (see step 3) |
| Tools | `curl`, `openssl`, `tar`, `sha256sum` (already there on a normal server) |
| Another device | A phone or computer signed in to the same tailnet, to open the panel |

The installer only looks at your server and adds Vigia. It does not change SSH, the firewall, Docker
or Tailscale. If something is missing it stops with an error code (see [Common problems](#common-problems)).

## 0. Update the server

A fresh server usually has pending security updates, and Vigia's status light turns amber for them.
Do this first, and restart if it asks you to:

```bash
sudo apt update && sudo apt upgrade -y
[ -f /var/run/reboot-required ] && sudo reboot
```

## 1. Install Docker

Follow the official guide for your system and stop after the "verify" step:
<https://docs.docker.com/engine/install/ubuntu/> or <https://docs.docker.com/engine/install/debian/>.
Use Docker's own repository (the `docker-ce` and `docker-compose-plugin` packages). Check it:

```bash
docker version --format '{{.Server.Version}}'    # 24 or higher
docker compose version --short                   # 2.24 or higher
```

## 2. Install Tailscale

Follow <https://tailscale.com/download/linux>, then sign in and give the server a name:

```bash
sudo tailscale up --hostname my-server
tailscale ip -4                                   # shows an address like 100.x.y.z
```

If your tailnet uses Tailnet Lock, a device that is already trusted must sign the new server
(`tailscale lock status` shows the exact command to run). If you use access rules (ACLs), the device
you will browse from needs to reach this server on port 443 (and 22 for SSH).

## 3. Turn on HTTPS for your tailnet

Open <https://login.tailscale.com/admin/dns>, scroll to **HTTPS Certificates** and press **Enable HTTPS**.
Vigia uses it to get a real certificate for the server name (for example `my-server.tail1234.ts.net`).
Note that certificate names are written to public certificate logs, so your tailnet name becomes
public. If you do not want that, use your own domain (step 4, option 2).

## 4. Run the installer

Download the installer and the bundle of the version you want, then run it as root:

```bash
curl -fsSL https://github.com/ariinromeror/vigia/releases/latest/download/install.sh -o install.sh
sudo bash install.sh
```

To pin a version (and for a pre-release, which is never "latest"):

```bash
curl -fsSL https://github.com/ariinromeror/vigia/releases/download/v2.0.0/install.sh -o install.sh
sudo bash install.sh --version v2.0.0
```

**Optional: prove who built the release** (from `v1.0.0-rc.2`). Each release has a GitHub attestation for
`install.sh` and the bundle. With the [GitHub CLI](https://cli.github.com/) on any computer:

```bash
base=https://github.com/ariinromeror/vigia/releases/download/v2.0.0
curl -fsSLO "$base/vigia-bundle.tar.gz" && curl -fsSLO "$base/install.sh"
gh attestation verify vigia-bundle.tar.gz --repo ariinromeror/vigia
gh attestation verify install.sh --repo ariinromeror/vigia
```

The installer itself checks only `SHA256SUMS`, which catches a damaged download but not a swapped file.

The installer downloads the bundle, checks it against `SHA256SUMS` (it stops with
`INSTALL_BUNDLE_CHECKSUM` if they differ) and then, in order:

1. checks your server (pre-flight);
2. asks how you will open the panel:
   1. **The Tailscale name of this server** (recommended). The certificate comes from `tailscale cert`
      and is renewed weekly by a timer.
   2. **Your own domain with Cloudflare.** It asks for the domain, an email and a Cloudflare API token
      (hidden while you type). The token stays in `/opt/vigia/.env` (mode 600) because the web server
      needs it at start. The domain must have a DNS-only `A` record pointing to the server's Tailscale IP;
      the token needs permission to edit that zone's DNS.
3. creates the secrets in `/opt/vigia/.env` (values are never printed);
4. makes your **backup key** (next section);
5. installs the host timers (facts, journal, SMART, nightly backup, certificate renewal) and the two sockets
   that the repairs "repeat the backup" and "free space" use;
6. downloads the images and starts Vigia, waiting until everything is healthy (a few minutes);
7. prints the address and the **setup code**.

### Save your backup key

Backups are encrypted. The installer creates the key pair and shows the **private key once**, like this:

```
  AGE-SECRET-KEY-1XXXXXXXX...
Type the last 4 characters of the key to confirm you saved it:
```

Copy it to a password manager or write it on paper, then type its last 4 characters. Only the public
part stays on the server. **Without the private key a backup cannot be opened**, and nobody can
recover it for you. Backups are written nightly to `/var/backups/vigia`. Copying them off the machine
(Cloudflare R2) is optional; without it the panel reports the backups as fine with "off-site: no".

### The setup code

At the end you see something like:

```
  Open:  https://my-server.tail1234.ts.net   (from a device signed in to your Tailscale network)
  Code:  K7QM-2D9X-4HTE
```

The code works for the first-run wizard only, is valid for 24 hours and burns after 10 wrong tries.
Lost it or it expired? Make another: `sudo vigia setup-code`. Once the wizard has created the user,
no more codes can be made.

## 5. The first-run wizard

On a device in your tailnet, open the address. The device must use Tailscale's DNS (MagicDNS on in the
console, and "Use Tailscale DNS settings" on in the device's Tailscale app); if the name does not
resolve, that is the reason. First it asks for the **setup code** (spaces, dashes and
capitals do not matter). Then seven steps:

![Setup code screen](img/install/01-codigo.png)

1. **Address**: confirms the address you chose in the installer.
2. **User**: choose a user name and a password.
3. **Code**: scan the QR with an authenticator app (or copy the key) and type the 6-digit code.
   This creates the only user and signs you in.
4. **AI key** (optional): paste a key from a provider to get plain-language explanations of problems.
5. **Phone** (optional): install the panel on your phone and turn on notifications.
6. **Watcher** (optional): an `https://` link from a monitoring service (for example Healthchecks)
   that Vigia pings, so you are warned if the whole server goes silent.
7. **Done**: shows the status light.

![The status light after the wizard](img/install/06-semaforo.png)

Steps 4 to 6 can be skipped and done later in **Settings**. Green means everything is healthy; if it is
not green it lists the reasons and lets you in anyway.
After "Done" the wizard is closed for good: the address goes straight to the login.

**The first minutes can show a few "problems".** While Vigia starts for the first time, some containers
write messages that look like errors (for example the database's first-start warnings, or the watcher
failing to reach the panel for a few seconds before it is ready). Vigia records them. Open **Problems**,
read them, and press **Mark as resolved** on the ones that are only start-up noise; the light goes green after the
next check (about a minute). If a problem comes back after you resolved it, it is real.

## After the wizard (optional)

**Face or fingerprint.** On each device, open **Settings** → **Sign-in** → **Add this device**. It asks for a
6-digit code and then for your face, fingerprint or device PIN. A session opened this way lasts 90 days from
its last use; restarting, stopping or changing things still asks for the code. You can remove a device there.

**Repair with Claude.** Vigia works the same without it. It needs Claude Code on your computer (not on the
server), a clone of this repository there, and Node 26 with pnpm.

1. On your computer, in the clone: `pnpm install`, then `bash tools/reparar/install.sh`.
2. Point it at your panel: `node tools/reparar/src/main.ts set-url https://<your panel>`.
3. In the panel: **Settings** → **Repairer key** → **Create key** (it asks for a code). Press **Copy**: the key
   is shown only once.
4. Back on the computer: `node tools/reparar/src/main.ts save-key --from-clipboard`.

The key reads reports, leaves notes and proposes repairs. It cannot approve anything. Revoke it in the same
place at any time. The Claude Code skill is written in Spanish for now. Details:
[tools/reparar](../tools/reparar/README.md).

## Daily use

```bash
vigia check           # versions, containers and hardening advice (changes nothing)
sudo vigia setup-code # a new setup code (only before the user exists)
```

## Updating

```bash
sudo vigia update              # latest release
sudo vigia update v2.0.0       # a specific one
```

Update order: it downloads the new images first (a failed download changes nothing), saves a copy of
the database to `/opt/vigia/updates/pre-update.dump` (readable only by root, deleted when the new
version is healthy), starts the new version and waits. If it does not become healthy it goes back to
the previous files and version by itself, and restores the database copy only if the new version
had changed it. Exit code 3 and `UPDATE_ROLLED_BACK` mean "it failed and you are back where you were".
Exit code 4, `UPDATE_ROLLBACK_FAILED`, means going back failed too; the message gives the path of your
database copy: keep it and ask for help.

Coming from or going back to v1.0.0:

- v1.0.0 could also back up another app's folder, set in `VIGIA_JOBOPS_DATA_DIR`. Later versions ignore that line and
  back up only Vigia's database: if yours pointed to real data, back that folder up another way before updating.
- v1.0.0 does not start without that line. If you first installed a later version, add
  `VIGIA_JOBOPS_DATA_DIR=` with the path of an empty folder to `/opt/vigia/.env` before `sudo vigia update v1.0.0`.
- The `vigia update` of v1.0.0 (and of the betas before v2.0.0-beta.6) does not know the two host sockets that the
  repairs "repeat the backup" and "free space" use. After that first update, run once
  `sudo bash /opt/vigia/releases/<version>/host/repairs/install-repairs.sh`. Later updates do it by themselves.

Tested on 2026-12-22: v1.0.0 → v2.0.0-beta.6 → v1.0.0 → v2.0.0-beta.6 on a clean Ubuntu 26.04 virtual machine
(with a [stand-in for Tailscale](../tools/vm/README.md#without-a-tailnet)), data kept.

## Uninstalling

```bash
sudo vigia uninstall           # removes Vigia, keeps your data
sudo vigia uninstall --purge   # removes the data too
```

The first removes containers, the network, Vigia's systemd units and the `vigia` command, and keeps
the Docker volumes (the database), `/opt/vigia/.env` and `/var/backups/vigia`, telling you where they
are. After the first form the `vigia` command is gone, so `--purge` is no longer available: delete
those by hand, or use `--purge` from the start. `--purge` also deletes those and asks you to type `delete everything`. Neither touches Docker or
Tailscale. To install again after the first form, delete `/opt/vigia/.env` only if you want a clean
start (this also loses access to the old data: the secrets in it protect the database).

## Hardening

The installer never changes your security settings; it only warns. Each warning links here.

| Warning | What to do |
|---------|-----------|
| SSH accepts passwords | Put your public key in `~/.ssh/authorized_keys`, test a second login, then set `PasswordAuthentication no` in `/etc/ssh/sshd_config.d/10-vigia.conf` and run `sudo systemctl reload ssh`. |
| SSH allows root login | Set `PermitRootLogin no` in the same file and reload SSH. |
| No active firewall | `sudo ufw default deny incoming`, `sudo ufw allow in on tailscale0`, then `sudo ufw enable`. Allow SSH on `tailscale0` first so you do not lock yourself out. |
| Automatic updates are off | `sudo apt install unattended-upgrades && sudo dpkg-reconfigure -plow unattended-upgrades` |
| A container listens on every address | Publish its port as `127.0.0.1:PORT:PORT`, or on the Tailscale IP only. Vigia's own containers never do this. |

The author's full step-by-step for a home server (SSH, firewall, Docker, Tailscale, a baseline score)
is in `docs/seguridad/blindaje.md` and the scripts in `infra/blindaje/`.

## Common problems

Every error starts with a code. Fix what it says and run the same command again.

| Code | Meaning and fix |
|------|-----------------|
| `INSTALL_NOT_ROOT` | Run with `sudo`. |
| `INSTALL_MISSING_TOOL` | Install the tool it names (`apt install curl openssl tar coreutils`). |
| `INSTALL_OS_UNSUPPORTED` | Not Ubuntu LTS or Debian 12/13. To try anyway: `sudo bash install.sh --force`. |
| `INSTALL_LOW_MEMORY` | Less than 1.8 GiB of RAM. Vigia needs at least 2 GB. |
| `INSTALL_LOW_DISK` | Less than 10 GiB free for Docker. Free space (`docker system prune`, old logs) and retry. |
| `INSTALL_NO_DOCKER` | Docker is missing, older than 24 or not running. See step 1. |
| `INSTALL_NO_COMPOSE` | Docker Compose older than 2.24 or missing. Install `docker-compose-plugin`. |
| `INSTALL_NO_TAILSCALE` | Tailscale is not installed. See step 2. |
| `INSTALL_TAILSCALE_DOWN` | Tailscale has no address. Run `sudo tailscale up`. |
| `INSTALL_TS_HTTPS_OFF` | HTTPS is off for your tailnet. See step 3, then run the installer again. |
| `INSTALL_PORT_BUSY` | Something already listens on port 443 on the Tailscale address. Stop it (`sudo ss -ltnp 'sport = :443'`). |
| `INSTALL_ALREADY_INSTALLED` | `/opt/vigia/.env` exists. Use `vigia update`. |
| `INSTALL_DOWNLOAD_FAILED` | The bundle could not be downloaded. Check the network and the version name. |
| `INSTALL_BUNDLE_CHECKSUM` | The bundle does not match `SHA256SUMS`. Nothing was installed; download again. |
| `INSTALL_BUNDLE_INVALID` | The bundle is missing files. Download again. |
| `INSTALL_TLS_INPUT` | A required answer (domain, email, Cloudflare token) was empty. |
| `INSTALL_BACKUP_KEY` | The backup key could not be made or confirmed. Run the installer again. |
| `INSTALL_HOST_UNIT` | A systemd piece failed. The message gives the command to run by hand. |
| `INSTALL_START_FAILED` | Images could not be pulled or the stack is not healthy. `sudo docker compose --project-directory /opt/vigia logs`. |
| `INSTALL_SETUP_CODE` / `SETUP_CODE_FAILED` | The code could not be made. Wait a minute and run `sudo vigia setup-code`. |
| `TLS_CERT_FAILED` | `tailscale cert` failed. Check HTTPS (step 3) and `journalctl -u vigia-tls-cert`. |
| `UPDATE_DOWNLOAD_FAILED` | Images for the new version could not be pulled. Nothing was changed. |
| `UPDATE_DUMP_FAILED` | The safety copy of the database failed. Nothing was changed. |
| `UPDATE_ROLLED_BACK` | The new version failed; you are back on the old one. See the logs, wait for a fixed version. |
| `UPDATE_ROLLBACK_FAILED` | See [Updating](#updating). |
| `UNINSTALL_NOT_CONFIRMED` | The phrase was not `delete everything`; nothing was changed. |

In the wizard: `SETUP_CODE_INVALID` (typo), `SETUP_CODE_EXPIRED` and `SETUP_CODE_BURNED` (make a new code
with `sudo vigia setup-code`), `SETUP_NOT_PRIVATE` (open the address from a device inside your tailnet),
`SETUP_ALREADY_DONE` (the wizard is closed; sign in).
