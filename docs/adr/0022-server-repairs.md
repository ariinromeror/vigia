# ADR 0022: Repairs that change the server

Status: accepted (2026-12-21)

## Context

Claude can propose a repair and the owner approves it with the 6-digit code. Step 7 added restart, stop and start of an
app. This step adds the two repairs that touch the host itself: repeat the backup and free disk space. They need two
things the containers cannot do alone: start a host service, and know which images the installed and the previous
version use.

## Decisions

- **A closed list.** `RepairKind` has five kinds: `restart`, `stop`, `start`, `backup`, `free-space`. Each kind is one
  piece in `apps/api/src/repairs/kinds/`. Adding a kind is code with its test, never a setting.
- **Two sockets on the host, one job each.** `/run/vigia/backup-now.sock` and `/run/vigia/images-in-use.sock`, made by
  systemd with `Accept=yes`, group `docker`, mode `0660` and `MaxConnections=1`. The service behind each one has
  `StandardInput=null`: it never reads what it is sent, so a caller cannot ask for anything but "now".
- **The backup socket only starts the existing service.** If `vigia-backup.service` is already running it says `busy`
  and starts nothing; otherwise it starts it without waiting and says `started`. A second request while it runs ends the
  repair as `failed` with `backup-busy`.
- **The images socket only reads.** It says which images the installed version and the previous one use
  (`/opt/vigia/docker-compose.yml`, `.env`, `updates/previous/`). It runs with `ProtectSystem=strict` and
  `ReadOnlyPaths=/opt/vigia`, so it cannot delete anything. `vigia update` now writes `previous/version` for it.
- **The gatekeeper decides and deletes, in TypeScript.** The rule of what is safe is a pure function
  (`planFreeSpace`) with ordinary tests. Only images are ever removed, never containers, volumes, backups or the build
  cache. An image stays if any container (running or stopped) uses it, or if the installed or previous version names it
  by tag or digest. Going back one version therefore always works.
- **When in doubt, nothing is deleted.** If the socket does not answer, the gatekeeper raises `GK_FREE_SPACE_UNSAFE`
  before it lists or deletes anything. If the host says `complete: false` (it could not work out every image), every
  `ghcr.io/ariinromeror/vigia-*` image is kept.
- **Never forced.** Each tag is removed on its own with `DELETE /images/<tag>?noprune=false`, no `force`. If Docker refuses
  (409) that image is skipped and counted.
- **The estimate is seen before the yes.** The proposal stores `preview = { bytes, images }` ("up to X", because layers
  shared between images make the sum a maximum). With nothing to free the proposal is refused (`REPAIR_NOTHING_TO_FREE`).
- **`vigia update` installs the pieces.** After the new version starts, the host pieces of that release are installed. If
  that fails the update still counts as done and only warns, because the new version already works. A release that
  predates the repairs has no installer and is skipped quietly, so going back with `vigia update <older tag>` is clean.
  `vigia uninstall` removes the four new units and the two scripts.

## Consequences

- The `vigia` command that is running an update is the one already installed. The first update that brings these pieces
  therefore does not install them by itself; they are installed by hand once
  (`sudo bash /opt/vigia/releases/<tag>/host/repairs/install-repairs.sh`), and from then on every update does it.
- Both sockets give the `docker` group nothing new: that group can already do everything in Docker. They add no way to
  run anything the owner has not approved.
- Deleting images is the only repair that cannot be undone by itself. It is limited to images nobody uses and it needs
  the owner's code each time.
