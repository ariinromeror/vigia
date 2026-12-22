# ADR 0012: Installer, updates and releases

Status: accepted (2026-12-13). Updated by ADR 0022 (updates also install the host pieces of the repairs).

## Context

Until block 9 only the owner installed Vigia, by hand (`init-secrets.sh`, `deploy.sh`, `create-user.ts`).
Another person must be able to install it with one command on a server that already has Docker and
Tailscale, update it safely and remove it.

## Decisions

- **One bundle per release.** A tag `v*` publishes `vigia-bundle.tar.gz`, `SHA256SUMS` and `install.sh` as a
  GitHub release (`.github/workflows/release.yml`). `install.sh` downloads the bundle, checks the checksum and
  runs the `setup.sh` inside it. The images are not rebuilt: they exist in GHCR under the commit's short sha.
  `make-bundle.sh` lists the files by name, so an `.env` can never end up inside. Signing the bundle is in `docs/IDEAS.md`.
- **Two certificate modes.** `tailscale` (default): a host timer runs `tailscale cert` as root and Caddy reads the
  files from `/opt/vigia/certs`; this avoids changing the Tailscale setup of someone else's machine.
  `cloudflare`: Caddy asks for the certificate by DNS; the Cloudflare token stays in `.env` (mode 600) because Caddy
  needs it at start. This is a conscious departure from spec §9.3.
- **One-time setup code.** The first-run wizard is locked behind a code made on the server
  (`vigia setup-code`); only its hash is stored, it expires in 24 h and burns after 10 wrong tries.
- **Updates keep an unencrypted dump.** `vigia update` writes `pg_dump` to `/opt/vigia/updates/pre-update.dump`
  (mode 600, root only, only the last one) before touching anything. It is not encrypted because the nightly
  encrypted backups need the age key the user keeps offline, and an update must be able to go back by itself.
  The dump is deleted when the new version is healthy. If the new version fails to start, the old files and
  version return; if the number of applied migrations changed, the dump is restored with `pg_restore --clean`.
  Exit codes: 3 `UPDATE_ROLLED_BACK`, 4 `UPDATE_ROLLBACK_FAILED` (the dump is kept and its path is printed).
- **The pull happens first.** The images of the new version are pulled before anything is changed, so a failed
  download leaves the machine exactly as it was.
- **Uninstall keeps data.** `vigia uninstall` removes containers, network, Vigia's systemd units and the command;
  it keeps the Docker volumes, `/opt/vigia/.env` and `/var/backups/vigia`. `--purge` deletes those too and asks for
  the exact phrase `delete everything`. It never touches Docker or Tailscale.

## Consequences

- A release is only as good as the commit it points at: the workflow stops if the six images are missing.
- The dump holds the whole database in clear text on the server for the time of an update.
- Rolling back after a failed update loses what was written between the dump and the failure (minutes).
