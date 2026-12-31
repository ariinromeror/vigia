#!/usr/bin/env bats
load helper

IMAGES=(vigia-api vigia-worker vigia-gatekeeper vigia-backup vigia-caddy vigia-sample vigia-installer)

setup() {
  common_setup
  OUT="$TMP/out"
  export VIGIA_REPO_DIR="$TMP/repo"
  # The tester's own git settings (hooks, signing) must not reach this throwaway repository.
  export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null
  git init -q "$VIGIA_REPO_DIR"
  echo one >"$VIGIA_REPO_DIR/file.txt"
  mkdir "$VIGIA_REPO_DIR/infra"
  cp -r "$INSTALL_DIR" "$INSTALL_DIR/../compose" "$INSTALL_DIR/../host" "$VIGIA_REPO_DIR/infra/"
  git -C "$VIGIA_REPO_DIR" add .
  git -C "$VIGIA_REPO_DIR" -c user.name=t -c user.email=t@example.org commit -qm first
  SHA7="$(git -C "$VIGIA_REPO_DIR" rev-parse HEAD | cut -c1-7)"
}
teardown() { common_teardown; }

rehearse() { run bash "$INSTALL_DIR/rehearse.sh" "$@"; }
builds() { grep -c '^docker build ' "$STUB_LOG" || true; }

@test "refuses a tree with changes that are not committed" {
  echo two >"$VIGIA_REPO_DIR/file.txt"
  rehearse "$OUT"
  [ "$status" -ne 0 ]
  [[ "$output" == *REHEARSE_DIRTY_TREE* ]]
  [ "$(builds)" -eq 0 ]
}

@test "refuses changes that are staged but not committed" {
  echo two >"$VIGIA_REPO_DIR/file.txt"
  git -C "$VIGIA_REPO_DIR" add file.txt
  rehearse "$OUT"
  [ "$status" -ne 0 ]
  [[ "$output" == *REHEARSE_DIRTY_TREE* ]]
  [ "$(builds)" -eq 0 ]
}

@test "files that git does not follow do not stop it" {
  echo notes >"$VIGIA_REPO_DIR/untracked.md"
  rehearse "$OUT"
  [ "$status" -eq 0 ]
}

@test "files that git does not follow stay out of the images and the bundle" {
  echo forgotten >"$VIGIA_REPO_DIR/forgotten.ts"
  echo forgotten >"$VIGIA_REPO_DIR/infra/install/lib/forgotten.sh"
  rehearse "$OUT"
  [ "$status" -eq 0 ]
  grep -qx file.txt "$STUB_LOG.context"
  [ "$(grep -c forgotten "$STUB_LOG.context")" -eq 0 ]
  tar -tzf "$OUT/vigia-bundle.tar.gz" | { ! grep forgotten; }
}

@test "stops when the folder is not a git repository" {
  VIGIA_REPO_DIR="$TMP" rehearse "$OUT"
  [ "$status" -ne 0 ]
  [[ "$output" == *REHEARSE_NO_REPO* ]]
  [ "$(builds)" -eq 0 ]
}

@test "builds the seven images with the short sha and saves them" {
  rehearse "$OUT"
  [ "$status" -eq 0 ]
  [ "$(builds)" -eq 7 ]
  save_line="$(grep '^docker save ' "$STUB_LOG")"
  [ "$(wc -l <<<"$save_line")" -eq 1 ]
  for image in "${IMAGES[@]}"; do
    grep -q "^docker build .*-t ghcr.io/ariinromeror/$image:$SHA7 " "$STUB_LOG" || { echo "not built: $image"; return 1; }
    [[ "$save_line " == *" ghcr.io/ariinromeror/$image:$SHA7 "* ]] || { echo "not saved: $image"; return 1; }
  done
  ! grep -q push "$STUB_LOG"
}

@test "builds with the same Dockerfiles as CI" {
  rehearse "$OUT"
  ci="$INSTALL_DIR/../../.github/workflows/ci.yml"
  ci_files="$(grep -o 'apps/[a-z-]*/Dockerfile' "$ci" | sort)"
  [ "$(grep -o 'apps/[a-z-]*/Dockerfile' "$STUB_LOG" | sort)" = "$ci_files" ]
  grep -q "^docker build .*vigia-caddy:$SHA7 .*/infra/compose/caddy\$" "$STUB_LOG"
}

@test "the bundle carries the rehearsal version" {
  rehearse "$OUT"
  [ "$status" -eq 0 ]
  mkdir "$TMP/unpacked"
  tar -xzf "$OUT/vigia-bundle.tar.gz" -C "$TMP/unpacked"
  [ "$(cat "$TMP/unpacked/VERSION")" = "v0.0.0-dev.$SHA7" ]
  [ "$(cat "$TMP/unpacked/IMAGE_TAG")" = "$SHA7" ]
  [ -f "$OUT/SHA256SUMS" ]
  [ -f "$OUT/install.sh" ]
}

@test "the saved images can be read without being root" {
  rehearse "$OUT"
  [ "$status" -eq 0 ]
  [ "$(stat -c %a "$OUT/images.tar")" = 644 ]
}

@test "a failed build names the image and writes no bundle" {
  STUB_BUILD_FAIL=vigia-worker rehearse "$OUT"
  [ "$status" -ne 0 ]
  [[ "$output" == *REHEARSE_BUILD_FAILED*vigia-worker* ]]
  [ "$(grep -c '^docker save ' "$STUB_LOG")" -eq 0 ]
  [ ! -e "$OUT/vigia-bundle.tar.gz" ]
}

@test "a failed save stops before the bundle" {
  STUB_SAVE_FAIL=1 rehearse "$OUT"
  [ "$status" -ne 0 ]
  [[ "$output" == *REHEARSE_SAVE_FAILED* ]]
  [ ! -e "$OUT/vigia-bundle.tar.gz" ]
}

@test "asks for the output folder" {
  rehearse
  [ "$status" -ne 0 ]
  [[ "$output" == *REHEARSE_USAGE* ]]
  [ "$(builds)" -eq 0 ]
}
