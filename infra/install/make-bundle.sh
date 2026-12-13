#!/usr/bin/env bash
# Builds the release files: vigia-bundle.tar.gz, SHA256SUMS and a copy of install.sh.
# Usage: make-bundle.sh <image-sha> <release-tag> [out-dir]     (out-dir defaults to ./dist)
# The same input gives the same bytes. Only the files listed here go in: never an .env.
set -euo pipefail

die() { printf '%s: %s\n' "$1" "$2" >&2; exit 1; }

[[ $# -ge 2 ]] || die BUNDLE_BAD_ARGUMENT "usage: make-bundle.sh <image-sha> <release-tag> [out-dir]"
sha="$1" tag="$2" out="${3:-dist}"
[[ "$sha" =~ ^[0-9a-f]{7,40}$ ]] || die BUNDLE_BAD_ARGUMENT "image sha '$sha' must be 7 to 40 hex characters"
[[ "$tag" =~ ^v[0-9][A-Za-z0-9._-]*$ ]] || die BUNDLE_BAD_ARGUMENT "release tag '$tag' must look like v1.2.3 or v1.2.3-rc.1"

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
infra="$here/.."
stage="$(mktemp -d)"
trap 'rm -rf "${stage:?}"' EXIT

mkdir "$stage/compose"
cp -r "$here/lib" "$stage/lib"
cp "$here/setup.sh" "$here/vigia" "$stage/"
for f in docker-compose.yml Caddyfile Caddyfile.tailscale gen-vapid.sh gen-backup-db-password.sh add-backup-secrets.sh; do
  cp "$infra/compose/$f" "$stage/compose/$f" || die BUNDLE_MISSING_FILE "infra/compose/$f is missing"
done
cp -r "$infra/host" "$stage/host"
printf '%s\n' "$tag" >"$stage/VERSION"
printf '%s\n' "$sha" >"$stage/IMAGE_TAG"

mkdir -p "$out"
tar --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner -cf - -C "$stage" . | gzip -n >"$out/vigia-bundle.tar.gz"
(cd "$out" && sha256sum vigia-bundle.tar.gz >SHA256SUMS)
cp "$here/install.sh" "$out/install.sh"
echo "Bundle for $tag (images $sha) written to $out"
