#!/usr/bin/env bats
load helper
setup() { common_setup; OUT="$TMP/dist"; }
teardown() { common_teardown; }

make() { run bash "$INSTALL_DIR/make-bundle.sh" "${1-abc1234}" "${2-v1.0.0-rc.1}" "$OUT"; }

@test "make-bundle writes the bundle, SHA256SUMS and install.sh" {
  make
  [ "$status" -eq 0 ]
  [ -f "$OUT/vigia-bundle.tar.gz" ]
  [ -f "$OUT/SHA256SUMS" ]
  cmp "$OUT/install.sh" "$INSTALL_DIR/install.sh"
  (cd "$OUT" && sha256sum --check --status SHA256SUMS)
}

@test "the bundle has the tags and everything setup.sh needs" {
  make
  tar -xzf "$OUT/vigia-bundle.tar.gz" -C "$TMP" --one-top-level=unpacked
  u="$TMP/unpacked"
  [ "$(cat "$u/VERSION")" = v1.0.0-rc.1 ]
  [ "$(cat "$u/IMAGE_TAG")" = abc1234 ]
  for f in setup.sh vigia lib/start.sh lib/update.sh compose/docker-compose.yml compose/Caddyfile compose/Caddyfile.tailscale \
    compose/gen-vapid.sh compose/add-backup-secrets.sh host/tls/install-tls.sh host/install-backup-timer.sh; do
    [ -f "$u/$f" ] || { echo "missing $f"; return 1; }
  done
  bash -n "$u/setup.sh"
}

@test "bundle contains no .env and no secrets" {
  make
  tar -tzf "$OUT/vigia-bundle.tar.gz" | { ! grep -E '(^|/)\.env|\.pem$|\.key$|tests/|\.bats$'; }
  command -v gitleaks >/dev/null || skip "gitleaks not installed"
  mkdir "$TMP/scan" && tar -xzf "$OUT/vigia-bundle.tar.gz" -C "$TMP/scan"
  run gitleaks dir --no-banner --redact "$TMP/scan"
  [ "$status" -eq 0 ]
}

@test "make-bundle is repeatable: same input, same bytes" {
  make
  first="$(sha256sum "$OUT/vigia-bundle.tar.gz" | cut -d' ' -f1)"
  OUT="$TMP/dist2"; make
  [ "$first" = "$(sha256sum "$OUT/vigia-bundle.tar.gz" | cut -d' ' -f1)" ]
}

@test "make-bundle rejects a bad sha or tag" {
  make 'abc;rm' v1.0.0
  [ "$status" -ne 0 ]
  [[ "$output" == *BUNDLE_BAD_ARGUMENT* ]]
  make abc1234 'v1 0'
  [ "$status" -ne 0 ]
  make
  run bash "$INSTALL_DIR/make-bundle.sh"
  [ "$status" -ne 0 ]
}

# --- image digests (--digests) -------------------------------------------------------------

IMAGES=(vigia-api vigia-worker vigia-gatekeeper vigia-backup vigia-caddy vigia-sample vigia-installer)

# write_digests FILE: one valid line per own image; digest = image index in hex, padded to 64.
write_digests() {
  local i=1 image
  : >"$1"
  for image in "${IMAGES[@]}"; do
    printf '%s sha256:%064x\n' "$image" "$i" >>"$1"
    i=$((i + 1))
  done
}

make_pinned() { run bash "$INSTALL_DIR/make-bundle.sh" abc1234 v1.0.0-rc.2 "$OUT" --digests "$1"; }

@test "bundle compose pins every own image by digest" {
  write_digests "$TMP/digests"
  make_pinned "$TMP/digests"
  [ "$status" -eq 0 ]
  tar -xzf "$OUT/vigia-bundle.tar.gz" -C "$TMP" --one-top-level=unpacked
  compose="$TMP/unpacked/compose/docker-compose.yml"
  i=1
  for image in "${IMAGES[@]}"; do
    want="$(printf 'ghcr.io/ariinromeror/%s:abc1234@sha256:%064x' "$image" "$i")"
    grep -qF "image: $want" "$compose" || { echo "not pinned: $image"; return 1; }
    i=$((i + 1))
  done
  ! grep -q 'VIGIA_VERSION}' "$compose"
  [ "$(cat "$TMP/unpacked/IMAGE_TAG")" = abc1234 ]
}

@test "bundle with digests leaves third-party images untouched" {
  write_digests "$TMP/digests"
  make_pinned "$TMP/digests"
  tar -xzf "$OUT/vigia-bundle.tar.gz" -C "$TMP" --one-top-level=unpacked
  [ "$(grep -c 'image: postgres:18.7-alpine@sha256:' "$TMP/unpacked/compose/docker-compose.yml")" -eq 2 ]
}

@test "missing or malformed digest fails with BUNDLE_DIGESTS_INVALID" {
  write_digests "$TMP/digests"
  grep -v '^vigia-caddy ' "$TMP/digests" >"$TMP/missing"
  sed 's/^vigia-api sha256:.*/vigia-api sha256:abc123/' "$TMP/digests" >"$TMP/short"
  sed 's/^vigia-api sha256:/vigia-api md5:/' "$TMP/digests" >"$TMP/algorithm"
  { cat "$TMP/digests"; echo "vigia-other sha256:$(printf '%064x' 9)"; } >"$TMP/unknown"
  { cat "$TMP/digests"; echo "vigia-api sha256:$(printf '%064x' 9)"; } >"$TMP/twice"
  for bad in missing short algorithm unknown twice nowhere; do
    make_pinned "$TMP/$bad"
    [ "$status" -ne 0 ] || { echo "accepted: $bad"; return 1; }
    [[ "$output" == *BUNDLE_DIGESTS_INVALID* ]] || { echo "no code for: $bad: $output"; return 1; }
  done
  [ ! -e "$OUT/vigia-bundle.tar.gz" ]
}

@test "--digests without a file fails with BUNDLE_BAD_ARGUMENT" {
  run bash "$INSTALL_DIR/make-bundle.sh" abc1234 v1.0.0-rc.2 "$OUT" --digests
  [ "$status" -ne 0 ]
  [[ "$output" == *BUNDLE_BAD_ARGUMENT* ]]
}

@test "bundle with digests is still byte-for-byte reproducible" {
  write_digests "$TMP/digests"
  make_pinned "$TMP/digests"
  first="$(sha256sum "$OUT/vigia-bundle.tar.gz" | cut -d' ' -f1)"
  OUT="$TMP/dist2"; make_pinned "$TMP/digests"
  [ "$first" = "$(sha256sum "$OUT/vigia-bundle.tar.gz" | cut -d' ' -f1)" ]
}
