# ADR 0014: Release integrity (digests and attestation)

Status: accepted (2026-12-15)

## Context

A release is a bundle (`vigia-bundle.tar.gz`) plus `SHA256SUMS` and `install.sh`. Until `v1.0.0-rc.1` the bundle's
compose file named the own images by a movable tag (`ghcr.io/ariinromeror/vigia-api:<sha>`). A tag in a registry
can be pushed again, so the same release could install different bytes later. `SHA256SUMS` sits next to the
bundle, so it only proves the download was not damaged, not who made it.

## Decisions

- **Own images are pinned by digest inside the bundle.** `make-bundle.sh --digests <file>` rewrites each of the
  6 own images to `<image>:<sha>@sha256:<digest>`. A missing, repeated, unknown or malformed line stops the build
  with `BUNDLE_DIGESTS_INVALID`. The digests come from `docker buildx imagetools inspect` in the release flow,
  for the images CI already scanned with Trivy and pushed for that commit. The tag stays in the reference so
  the person reading `docker ps` still sees which build it is.
- **The bundle and `install.sh` carry a GitHub attestation** (`actions/attest-build-provenance`, no keys to keep).
  Anyone can run `gh attestation verify vigia-bundle.tar.gz --repo ariinromeror/vigia`. It proves the file was
  built by this repository's release workflow from the tagged commit.
- **The installer keeps checking only `SHA256SUMS`.** Forcing `gh` on every server would add a dependency and a
  login. The attestation check is optional and documented in `docs/install.md`.
- **`vigia update` downloads the images the new compose file names**, not the ones the old file names. Otherwise
  an update between two digest releases would pull nothing, and the safety "download first, change nothing if it
  fails" would stop working.
  It reads a scratch copy of `.env` that already has the secrets the new release adds, because compose
  interpolates the whole file even to pull; the real `.env` is not touched until the download worked.
- **The way back does not depend on the compose file format.** `rollback.sh` puts the saved compose file and the old
  `VIGIA_VERSION` back; a tag compose and a digest compose both work (tested in both directions).

## Rejected

- **cosign or minisign signatures.** Stronger in theory (an offline key outside GitHub), but a key to store, rotate
  and lose, and a new tool for every installer. For a one-person project the attestation covers the realistic
  threat (a changed file or image) without that burden. It does not cover a stolen GitHub account: see the
  remaining risk in `docs/seguridad/cadena-suministro.md`.
- **Pinning in `docker-compose.yml` inside the repository.** The digest is only known after CI builds the images,
  so the repository file would always lag. Pinning at bundle time keeps the repo file simple and the release exact.

## Consequences

- Release `v1.0.0-rc.2` is the first with digests. `rc.1` keeps working and is the way back.
- Every bundle depends on the images of its commit existing in GHCR; the release flow already checks this.
- Images are still `docker push` single-platform manifests (`linux/amd64`); a multi-platform index would change
  the digest rule only in how it is read, not in how it is pinned.
