# shellcheck shell=bash
# Gets a release bundle for `vigia update`: download (or a local file), checksum, unpack.
# Test hooks: VIGIA_DIR, VIGIA_RELEASE_URL.

# fetch_release VERSION BUNDLE_FILE: sets RELEASE, IMAGE_TAG and RELEASE_DIR.
# VERSION empty means the latest release; BUNDLE_FILE (with SHA256SUMS next to it) skips the download.
fetch_release() {
  local version="$1" bundle="$2" base url file work
  base="${VIGIA_RELEASE_URL:-https://github.com/ariinromeror/vigia/releases}"
  FETCH_WORK="$(mktemp -d)"
  trap 'rm -rf "${FETCH_WORK:?}"' EXIT
  work="$FETCH_WORK"
  if [[ -z "$bundle" ]]; then
    url="$base/latest/download"
    [[ -z "$version" ]] || url="$base/download/$version"
    for file in vigia-bundle.tar.gz SHA256SUMS; do
      curl -fsSL "$url/$file" -o "$work/$file" || die UPDATE_DOWNLOAD_FAILED "could not download $url/$file"
    done
    bundle="$work/vigia-bundle.tar.gz"
  fi
  [[ -f "$bundle" ]] || die UPDATE_DOWNLOAD_FAILED "bundle file not found: $bundle"
  check_bundle_sum "$bundle"
  mkdir "$work/unpacked"
  tar -xzf "$bundle" -C "$work/unpacked" || die UPDATE_BUNDLE_INVALID "the bundle cannot be unpacked"
  read_bundle_tags "$work/unpacked"
  RELEASE_DIR="$VIGIA_DIR/releases/$RELEASE"
  install -d -m 755 "$VIGIA_DIR/releases"
  rm -rf "${RELEASE_DIR:?}"
  mv "$work/unpacked" "$RELEASE_DIR"
}

check_bundle_sum() {
  local bundle="$1" sums
  sums="$(dirname "$bundle")/SHA256SUMS"
  [[ -f "$sums" ]] || die INSTALL_BUNDLE_CHECKSUM "SHA256SUMS not found next to the bundle"
  (cd "$(dirname "$bundle")" && grep " $(basename "$bundle")\$" SHA256SUMS | sha256sum --check --status -) \
    || die INSTALL_BUNDLE_CHECKSUM "the bundle does not match SHA256SUMS; it may be damaged or altered. Nothing was changed"
}

read_bundle_tags() {
  local dir="$1" needed
  for needed in VERSION IMAGE_TAG vigia lib compose; do
    [[ -e "$dir/$needed" ]] || die UPDATE_BUNDLE_INVALID "the bundle has no $needed"
  done
  RELEASE="$(tr -d '[:space:]' <"$dir/VERSION")"
  IMAGE_TAG="$(tr -d '[:space:]' <"$dir/IMAGE_TAG")"
  [[ "$RELEASE" =~ ^[A-Za-z0-9._-]+$ && "$IMAGE_TAG" =~ ^[A-Za-z0-9._-]+$ ]] \
    || die UPDATE_BUNDLE_INVALID "VERSION or IMAGE_TAG has unexpected characters"
}
