# Deploying Vigía

Since block 9 the installer (`install.sh`) and the `vigia` command manage the server. The old scripts
(`deploy.sh`, `init-secrets.sh`) are kept in `infra/compose/` for history only; do not use them on an
installed server.

## First time on a new server

Follow [install.md](install.md).

## Update (the normal way)

On the server:

```
sudo vigia update v2.0.0     # a release tag; without a tag it takes the latest release
sudo vigia check             # version, containers and hardening advice
```

`vigia update` downloads the release bundle, checks its checksum, saves a safety copy of the database,
starts the new version and goes back by itself if the stack does not become healthy. The images are
those CI built for the commit the tag points at.

To publish a version: wait for a green CI run on `main`, then create and push the tag
(`git tag -a v2.0.0 -m v2.0.0 && git push origin v2.0.0`). The `Release` workflow checks the six images exist and
publishes the bundle, its checksums and `install.sh`.

## Rehearse a version before publishing it

To try a version on a real server before anything reaches GitHub. On the computer with the code, with
everything committed (it builds the last commit and refuses otherwise; it needs Docker with buildx):

```
sudo bash infra/install/rehearse.sh /tmp/rehearsal
```

It builds the six images, pushes nothing and leaves `images.tar`, `vigia-bundle.tar.gz`, `SHA256SUMS` and
`install.sh` in that folder. Copy them to a new folder on the server and, from there, as root:

```
docker load -i images.tar
mkdir bundle && tar -xzf vigia-bundle.tar.gz -C bundle
VIGIA_LIB_DIR="$PWD/bundle/lib" bash bundle/vigia update --bundle "$PWD/vigia-bundle.tar.gz"
```

The images are already there, so the update does not look for them in the registry. The version is called
`v0.0.0-dev.<commit>`. It goes back by itself if it does not start; to go back later, use
`sudo vigia update <release tag>`.

## This server (owner's laptop)

It was installed before the installer existed and moved to it on 2026-12-14 (v1.0.0-rc.1). Its `.env` has
`VIGIA_TLS_MODE=cloudflare` (certificate through the Cloudflare DNS challenge).
The previous `.env` is kept as `/opt/vigia/.env.before-installer`.

The panel domain (`VIGIA_DOMAIN`) must be a DNS-only `A` record pointing to the server's Tailscale IP; it only opens from devices inside the tailnet.
