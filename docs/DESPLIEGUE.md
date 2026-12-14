# Deploying Vigía

Since block 9 the installer (`install.sh`) and the `vigia` command manage the server. The old scripts
(`deploy.sh`, `init-secrets.sh`) are kept in `infra/compose/` for history only; do not use them on an
installed server.

## First time on a new server

Follow [install.md](install.md).

## Update (the normal way)

On the server:

```
sudo vigia update v1.0.0-rc.1     # a release tag; without a tag it takes the latest release
sudo vigia check                  # version, containers and hardening advice
```

`vigia update` downloads the release bundle, checks its checksum, saves a safety copy of the database,
starts the new version and goes back by itself if the stack does not become healthy. The images are
those CI built for the commit the tag points at.

To publish a version: wait for a green CI run on `main`, then create and push the tag
(`git tag -a v1.0.0 -m v1.0.0 && git push origin v1.0.0`). The `Release` workflow checks the six images exist and
publishes the bundle, its checksums and `install.sh`.

## This server (owner's laptop)

It was installed before the installer existed and moved to it on 2026-12-14 (v1.0.0-rc.1). Its `.env` has
`VIGIA_TLS_MODE=cloudflare` (certificate through the Cloudflare DNS challenge) and
`VIGIA_JOBOPS_DATA_DIR=/home/arin/job-ops/data` (job-ops data folder, included in the nightly backup).
The previous `.env` is kept as `/opt/vigia/.env.before-installer`.

The panel domain (`VIGIA_DOMAIN`) must be a DNS-only `A` record pointing to the server's Tailscale IP; it only opens from devices inside the tailnet.
