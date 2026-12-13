#!/usr/bin/env bats
load helper
setup() {
  common_setup
  rm -rf "$VIGIA_DIR"
  PKG="$TMP/pkg"; mkdir -p "$PKG/src"
  printf '#!/usr/bin/env bash\necho "setup args: $*" >>"%s"\n' "$STUB_LOG" >"$PKG/src/setup.sh"
  printf 'v9.9.9\n' >"$PKG/src/VERSION"
  printf 'abc1234\n' >"$PKG/src/IMAGE_TAG"
  tar -czf "$PKG/vigia-bundle.tar.gz" -C "$PKG/src" .
  (cd "$PKG" && sha256sum vigia-bundle.tar.gz >SHA256SUMS)
}
teardown() { common_teardown; }

@test "install refuses when /opt/vigia/.env exists" {
  mkdir -p "$VIGIA_DIR"; echo 'X=1' >"$VIGIA_DIR/.env"
  run bash "$INSTALL_DIR/install.sh" --bundle "$PKG/vigia-bundle.tar.gz"
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_ALREADY_INSTALLED* ]]
  [[ "$output" == *"vigia update"* ]]
  ! grep -q "setup args" "$STUB_LOG"
}

@test "install refuses when not root" {
  VIGIA_EUID=1000 run bash "$INSTALL_DIR/install.sh" --bundle "$PKG/vigia-bundle.tar.gz"
  [[ "$output" == *INSTALL_NOT_ROOT* ]]
}

@test "bad checksum stops with INSTALL_BUNDLE_CHECKSUM" {
  echo tampered >>"$PKG/vigia-bundle.tar.gz"
  run bash "$INSTALL_DIR/install.sh" --bundle "$PKG/vigia-bundle.tar.gz"
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_BUNDLE_CHECKSUM* ]]
  [ ! -e "$VIGIA_DIR/releases" ]
  ! grep -q "setup args" "$STUB_LOG"
}

@test "a good bundle is unpacked by version and setup.sh runs with the tags" {
  run bash "$INSTALL_DIR/install.sh" --bundle "$PKG/vigia-bundle.tar.gz" --force
  [ "$status" -eq 0 ]
  [ -f "$VIGIA_DIR/releases/v9.9.9/setup.sh" ]
  grep -q "setup args: --release v9.9.9 --image-tag abc1234 --force" "$STUB_LOG"
}

@test "a bundle without VERSION stops with INSTALL_BUNDLE_INVALID" {
  rm "$PKG/src/VERSION"
  tar -czf "$PKG/vigia-bundle.tar.gz" -C "$PKG/src" .
  (cd "$PKG" && sha256sum vigia-bundle.tar.gz >SHA256SUMS)
  run bash "$INSTALL_DIR/install.sh" --bundle "$PKG/vigia-bundle.tar.gz"
  [[ "$output" == *INSTALL_BUNDLE_INVALID* ]]
}

@test "without --bundle it downloads latest from the release url" {
  mkdir -p "$TMP/rel/latest/download"
  cp "$PKG/vigia-bundle.tar.gz" "$PKG/SHA256SUMS" "$TMP/rel/latest/download/"
  VIGIA_RELEASE_URL="file://$TMP/rel" run bash "$INSTALL_DIR/install.sh"
  [ "$status" -eq 0 ]
  grep -q "setup args: --release v9.9.9" "$STUB_LOG"
}

@test "--version picks that release and a missing download is INSTALL_DOWNLOAD_FAILED" {
  VIGIA_RELEASE_URL="file://$TMP/nothing" run bash "$INSTALL_DIR/install.sh" --version v1.0.0
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_DOWNLOAD_FAILED* ]]
}

@test "unknown options are refused" {
  run bash "$INSTALL_DIR/install.sh" --nope
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_USAGE* ]]
}
