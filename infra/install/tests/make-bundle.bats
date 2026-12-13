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
