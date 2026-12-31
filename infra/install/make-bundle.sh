#!/usr/bin/env bash
# Builds the release files: vigia-bundle.tar.gz, SHA256SUMS and a copy of install.sh.
# Usage: make-bundle.sh <image-sha> <release-tag> [out-dir] [--digests <file>]     (out-dir defaults to ./dist)
# --digests: one "<image> sha256:<64 hex>" line for each own image; the bundle's compose file then
# pins every own image as <image>:<sha>@sha256:<digest> instead of the movable tag.
# The same input gives the same bytes. Only the files listed here go in: never an .env.
set -euo pipefail

die() { printf '%s: %s\n' "$1" "$2" >&2; exit 1; }

OWN_IMAGES=(vigia-api vigia-worker vigia-gatekeeper vigia-backup vigia-caddy vigia-sample vigia-installer)
REGISTRY=ghcr.io/ariinromeror

positional=() digests_file=""
while (($#)); do
  case "$1" in
    --digests) [[ $# -ge 2 ]] || die BUNDLE_BAD_ARGUMENT "--digests needs a file"; digests_file="$2"; shift 2 ;;
    *) positional+=("$1"); shift ;;
  esac
done
set -- "${positional[@]+"${positional[@]}"}"
[[ $# -ge 2 ]] || die BUNDLE_BAD_ARGUMENT "usage: make-bundle.sh <image-sha> <release-tag> [out-dir] [--digests <file>]"
sha="$1" tag="$2" out="${3:-dist}"
[[ "$sha" =~ ^[0-9a-f]{7,40}$ ]] || die BUNDLE_BAD_ARGUMENT "image sha '$sha' must be 7 to 40 hex characters"
[[ "$tag" =~ ^v[0-9][A-Za-z0-9._-]*$ ]] || die BUNDLE_BAD_ARGUMENT "release tag '$tag' must look like v1.2.3 or v1.2.3-rc.1"

# pin_compose_digests FILE COMPOSE: checks the digest file and rewrites the own images of COMPOSE.
pin_compose_digests() {
  local file="$1" compose="$2" image digest extra seen=" "
  [[ -f "$file" ]] || die BUNDLE_DIGESTS_INVALID "digest file '$file' does not exist"
  while read -r image digest extra; do
    [[ -z "$image" || "$image" == \#* ]] && continue
    [[ -z "$extra" && " ${OWN_IMAGES[*]} " == *" $image "* ]] \
      || die BUNDLE_DIGESTS_INVALID "'$image' is not one of the own images or the line has extra text"
    [[ "$seen" != *" $image "* ]] || die BUNDLE_DIGESTS_INVALID "$image appears twice"
    [[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]] || die BUNDLE_DIGESTS_INVALID "$image needs a digest like sha256:<64 hex characters>"
    seen+="$image "
    sed -i "s|image: $REGISTRY/$image:\${VIGIA_VERSION}\$|image: $REGISTRY/$image:$sha@$digest|" "$compose"
  done <"$file"
  for image in "${OWN_IMAGES[@]}"; do
    [[ "$seen" == *" $image "* ]] || die BUNDLE_DIGESTS_INVALID "no digest for $image"
  done
  ! grep -q 'VIGIA_VERSION}' "$compose" || die BUNDLE_DIGESTS_INVALID "an own image is still not pinned in the compose file"
}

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
[[ -z "$digests_file" ]] || pin_compose_digests "$digests_file" "$stage/compose/docker-compose.yml"
cp -r "$infra/host" "$stage/host"
printf '%s\n' "$tag" >"$stage/VERSION"
printf '%s\n' "$sha" >"$stage/IMAGE_TAG"

mkdir -p "$out"
tar --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner -cf - -C "$stage" . | gzip -n >"$out/vigia-bundle.tar.gz"
(cd "$out" && sha256sum vigia-bundle.tar.gz >SHA256SUMS)
cp "$here/install.sh" "$out/install.sh"
echo "Bundle for $tag (images $sha) written to $out"
