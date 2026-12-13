#!/usr/bin/env bash
# Vigia installer: downloads a release bundle, checks it, unpacks it and runs its setup.sh.
# It is self-contained on purpose: it runs before any other Vigia file exists.
#
#   curl -fsSL https://github.com/ariinromeror/vigia/releases/latest/download/install.sh -o install.sh
#   sudo bash install.sh [--version vX.Y.Z] [--bundle FILE] [--force]
#
# --bundle FILE uses a local bundle (SHA256SUMS must sit next to it); --force goes on
# on an untested operating system. Test hooks: VIGIA_DIR, VIGIA_EUID, VIGIA_RELEASE_URL.
set -euo pipefail

die() {
  local code="$1"
  shift
  printf '%s: %s\n' "$code" "$*" >&2
  exit 1
}

dir="${VIGIA_DIR:-/opt/vigia}"
base_url="${VIGIA_RELEASE_URL:-https://github.com/ariinromeror/vigia/releases}"
version="" bundle="" force=""

while (($#)); do
  case "$1" in
    --version) version="${2:-}"; shift 2 || die INSTALL_USAGE "--version needs a value" ;;
    --bundle) bundle="${2:-}"; shift 2 || die INSTALL_USAGE "--bundle needs a file" ;;
    --force) force="--force"; shift ;;
    *) die INSTALL_USAGE "unknown option '$1'. Usage: install.sh [--version vX.Y.Z] [--bundle FILE] [--force]" ;;
  esac
done

[[ "${VIGIA_EUID:-$EUID}" -eq 0 ]] || die INSTALL_NOT_ROOT "run the installer as root: sudo bash install.sh"
[[ ! -e "$dir/.env" ]] || die INSTALL_ALREADY_INSTALLED "Vigia is already installed ($dir/.env exists). To upgrade use: vigia update"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

if [[ -z "$bundle" ]]; then
  url="$base_url/latest/download"
  [[ -z "$version" ]] || url="$base_url/download/$version"
  for file in vigia-bundle.tar.gz SHA256SUMS; do
    curl -fsSL "$url/$file" -o "$work/$file" || die INSTALL_DOWNLOAD_FAILED "could not download $url/$file"
  done
  bundle="$work/vigia-bundle.tar.gz"
fi
[[ -f "$bundle" ]] || die INSTALL_USAGE "bundle file not found: $bundle"

sums="$(dirname "$bundle")/SHA256SUMS"
[[ -f "$sums" ]] || die INSTALL_BUNDLE_CHECKSUM "SHA256SUMS not found next to the bundle"
(cd "$(dirname "$bundle")" && grep " $(basename "$bundle")\$" SHA256SUMS | sha256sum --check --status -) \
  || die INSTALL_BUNDLE_CHECKSUM "the bundle does not match SHA256SUMS; it may be damaged or altered. Nothing was installed"

mkdir "$work/unpacked"
tar -xzf "$bundle" -C "$work/unpacked"
for needed in VERSION IMAGE_TAG setup.sh; do
  [[ -f "$work/unpacked/$needed" ]] || die INSTALL_BUNDLE_INVALID "the bundle has no $needed"
done
release="$(tr -d '[:space:]' <"$work/unpacked/VERSION")"
image_tag="$(tr -d '[:space:]' <"$work/unpacked/IMAGE_TAG")"
[[ "$release" =~ ^[A-Za-z0-9._-]+$ && "$image_tag" =~ ^[A-Za-z0-9._-]+$ ]] \
  || die INSTALL_BUNDLE_INVALID "VERSION or IMAGE_TAG has unexpected characters"

target="$dir/releases/$release"
install -d -m 755 "$dir/releases"
rm -rf "$target"
mv "$work/unpacked" "$target"
echo "Unpacked $release into $target"

exec bash "$target/setup.sh" --release "$release" --image-tag "$image_tag" ${force:+"$force"}
