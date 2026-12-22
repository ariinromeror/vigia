#!/usr/bin/env bats
load update-helper
setup() { update_setup; }
teardown() { common_teardown; }

@test "update moves to the new version, installs the new files and the new command" {
  run_update
  [ "$status" -eq 0 ]
  [ "$(env_of VIGIA_VERSION)" = new2222 ]
  [ "$(env_of VIGIA_RELEASE)" = v1.0.0-rc.1 ]
  [ "$(cat "$VIGIA_DIR/docker-compose.yml")" = compose-v2 ]
  [ "$(cat "$VIGIA_DIR/Caddyfile")" = caddy-v2 ]
  grep -q "new vigia command" "$VIGIA_BIN_DIR/vigia"
  grep -q " up -d --wait" "$STUB_LOG"
}

@test "update keeps the dump only while the new version is not proven" {
  run_update
  [ "$status" -eq 0 ]
  [ ! -e "$VIGIA_DIR/updates/pre-update.dump" ]
}

@test "update takes the dump before it changes anything" {
  run_update
  line_dump="$(grep -n pg_dump "$STUB_LOG" | head -1 | cut -d: -f1)"
  line_up="$(grep -n " up " "$STUB_LOG" | head -1 | cut -d: -f1)"
  [ "$line_dump" -lt "$line_up" ]
}

@test "update adds new secrets and keeps old ones" {
  sed -i '/^VIGIA_API_DB_PASSWORD=/d' "$VIGIA_DIR/.env"
  run_update
  [ "$status" -eq 0 ]
  [ "$(env_of VIGIA_MASTER_KEY)" = old-VIGIA_MASTER_KEY ]
  [ -n "$(env_of VIGIA_API_DB_PASSWORD)" ]
  [[ "$output" == *"VIGIA_API_DB_PASSWORD"* ]]
  [[ "$output" != *"$(env_of VIGIA_API_DB_PASSWORD)"* ]]
  [ "$(stat -c %a "$VIGIA_DIR/.env")" = 600 ]
}

@test "update keeps VIGIA_JOBOPS_DATA_DIR from an old .env, so going back to v1.0.0 still works" {
  run_update
  [ "$status" -eq 0 ]
  [ "$(env_of VIGIA_JOBOPS_DATA_DIR)" = old-VIGIA_JOBOPS_DATA_DIR ]
}

@test "failed pull stops before touching the files or the db" {
  STUB_PULL_FAIL=new2222 run_update
  [ "$status" -ne 0 ]
  [[ "$output" == *UPDATE_DOWNLOAD_FAILED* ]]
  [ "$(env_of VIGIA_VERSION)" = old1111 ]
  [ "$(cat "$VIGIA_DIR/docker-compose.yml")" = compose-v1 ]
  ! grep -q "pg_dump\|pg_restore\| up " "$STUB_LOG"
}

@test "failed dump stops with UPDATE_DUMP_FAILED and changes nothing" {
  STUB_DUMP_FAIL=1 run_update
  [ "$status" -ne 0 ]
  [[ "$output" == *UPDATE_DUMP_FAILED* ]]
  [ "$(env_of VIGIA_VERSION)" = old1111 ]
  ! grep -q " up " "$STUB_LOG"
}

@test "bad checksum stops with INSTALL_BUNDLE_CHECKSUM" {
  echo tampered >>"$PKG/vigia-bundle.tar.gz"
  run_update
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_BUNDLE_CHECKSUM* ]]
  [ "$(env_of VIGIA_VERSION)" = old1111 ]
}

@test "download that fails stops with UPDATE_DOWNLOAD_FAILED" {
  VIGIA_RELEASE_URL="file://$TMP/nothing" run bash "$INSTALL_DIR/vigia" update v9.9.9
  [ "$status" -ne 0 ]
  [[ "$output" == *UPDATE_DOWNLOAD_FAILED* ]]
}

@test "update to the version already installed does nothing" {
  make_bundle v1.0.0-rc.0 old1111
  run_update
  [ "$status" -eq 0 ]
  [[ "$output" == *"already"* ]]
  ! grep -q "pg_dump\| up " "$STUB_LOG"
}

@test "update needs root" {
  VIGIA_EUID=1000 run_update
  [ "$status" -ne 0 ]
  [[ "$output" == *UPDATE_NOT_ROOT* ]]
}

@test "update refuses when Vigia is not installed" {
  rm "$VIGIA_DIR/.env"
  run_update
  [[ "$output" == *VIGIA_NOT_INSTALLED* ]]
}

@test "update downloads the images that the new compose file names" {
  run_update
  [ "$status" -eq 0 ]
  pull_line="$(grep ' pull ' "$STUB_LOG")"
  [[ "$pull_line" == *"-f $VIGIA_DIR/releases/v1.0.0-rc.1/compose/docker-compose.yml"* ]] || { echo "$pull_line"; return 1; }
}

@test "update does not download images the server already has" {
  run_update
  [ "$status" -eq 0 ]
  pull_line="$(grep ' pull ' "$STUB_LOG")"
  [[ "$pull_line" == *" pull --quiet --policy missing"* ]] || { echo "$pull_line"; return 1; }
}

@test "update downloads with the secrets the new release adds, and keeps the real .env until the pull worked" {
  sed -i '/^VIGIA_API_DB_PASSWORD=/d' "$VIGIA_DIR/.env"
  STUB_PULL_NEEDS=VIGIA_API_DB_PASSWORD run_update
  [ "$status" -eq 0 ]
  [[ "$output" != *UPDATE_DOWNLOAD_FAILED* ]]
  [ "$(grep -c 'secrets added' <<<"$output")" -eq 1 ]
}

@test "a failed pull leaves no new secrets in the real .env" {
  sed -i '/^VIGIA_API_DB_PASSWORD=/d' "$VIGIA_DIR/.env"
  STUB_PULL_FAIL=new2222 run_update
  [ "$status" -ne 0 ]
  ! grep -q '^VIGIA_API_DB_PASSWORD=' "$VIGIA_DIR/.env"
}

@test "update writes down the previous version, so the host can tell which images the way back needs" {
  run_update
  [ "$status" -eq 0 ]
  [ "$(cat "$VIGIA_DIR/updates/previous/version")" = old1111 ]
}

@test "update installs the host pieces of the new release once the new version runs" {
  run_update
  [ "$status" -eq 0 ]
  grep -q "^host:install-repairs$" "$STUB_LOG"
  line_up="$(grep -n " up -d --wait" "$STUB_LOG" | head -1 | cut -d: -f1)"
  line_host="$(grep -n "^host:install-repairs$" "$STUB_LOG" | head -1 | cut -d: -f1)"
  [ "$line_up" -lt "$line_host" ]
}

@test "a server that only has the host pieces of v1.0.0 gets the repairs sockets with the update" {
  run_update
  [ "$(grep -c "^host:" "$STUB_LOG")" -eq 5 ]
  [ "$(grep '^host:' "$STUB_LOG" | tail -1)" = host:install-repairs ]
}

@test "update does not install host pieces when the new version did not start" {
  STUB_UP_FAIL=new2222 run_update
  [ "$status" -eq 3 ]
  ! grep -q "^host:" "$STUB_LOG"
}

@test "update to a release without host pieces still works and says so" {
  BUNDLE_NO_HOST=1 make_bundle v1.0.0-rc.1 new2222
  run_update
  [ "$status" -eq 0 ]
  [[ "$output" == *"no host pieces"* ]]
  [ "$(env_of VIGIA_VERSION)" = new2222 ]
}

@test "update to an older release without the repairs installer skips it quietly" {
  BUNDLE_REPAIRS= make_bundle v1.0.0-rc.1 new2222
  run_update
  [ "$status" -eq 0 ]
  ! grep -q "host:install-repairs" "$STUB_LOG"
  [[ "$output" != *warning* ]]
}

@test "a host installer that fails only warns: the new version is already running" {
  HOST_FAIL=1 run_update
  [ "$status" -eq 0 ]
  [[ "$output" == *"warning"* ]]
  [ "$(env_of VIGIA_VERSION)" = new2222 ]
}
