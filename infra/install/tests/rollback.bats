#!/usr/bin/env bats
load update-helper
setup() { update_setup; }
teardown() { common_teardown; }

@test "rollback restores the dump when migrations changed" {
  STUB_UP_FAIL=new2222 STUB_UP_MIGRATES=new2222:9 run_update
  [ "$status" -eq 3 ]
  [[ "$output" == *UPDATE_ROLLED_BACK* ]]
  [ "$(env_of VIGIA_VERSION)" = old1111 ]
  [ "$(env_of VIGIA_RELEASE)" = v1.0.0-rc.0 ]
  [ "$(cat "$VIGIA_DIR/docker-compose.yml")" = compose-v1 ]
  [ "$(cat "$VIGIA_DIR/Caddyfile")" = caddy-v1 ]
  [ "$(cat "$STUB_LOG.restored")" = DUMPDATA ]
  grep -q "pg_restore --clean" "$STUB_LOG"
  [ -s "$VIGIA_DIR/updates/pre-update.dump" ]
}

@test "rollback keeps the dump when migrations did not change" {
  STUB_UP_FAIL=new2222 run_update
  [ "$status" -eq 3 ]
  [[ "$output" == *UPDATE_ROLLED_BACK* ]]
  [ "$(env_of VIGIA_VERSION)" = old1111 ]
  ! grep -q pg_restore "$STUB_LOG"
  [ -s "$VIGIA_DIR/updates/pre-update.dump" ]
}

@test "rollback starts the previous version again" {
  STUB_UP_FAIL=new2222 run_update
  [ "$(grep -c " up -d" "$STUB_LOG")" -eq 2 ]
}

@test "rollback keeps the old command and the old secrets" {
  STUB_UP_FAIL=new2222 run_update
  [ ! -e "$VIGIA_BIN_DIR/vigia" ]
  [ "$(env_of VIGIA_MASTER_KEY)" = old-VIGIA_MASTER_KEY ]
}

@test "a restore that fails ends with UPDATE_ROLLBACK_FAILED and keeps the dump" {
  STUB_UP_FAIL=new2222 STUB_UP_MIGRATES=new2222:9 STUB_RESTORE_FAIL=1 run_update
  [ "$status" -eq 4 ]
  [[ "$output" == *UPDATE_ROLLBACK_FAILED* ]]
  [[ "$output" == *pre-update.dump* ]]
  [ -s "$VIGIA_DIR/updates/pre-update.dump" ]
}

@test "the previous version failing to start ends with UPDATE_ROLLBACK_FAILED" {
  STUB_UP_FAIL="new2222 old1111" run_update
  [ "$status" -eq 4 ]
  [[ "$output" == *UPDATE_ROLLBACK_FAILED* ]]
}

DIGEST_COMPOSE='image: ghcr.io/ariinromeror/vigia-api:new2222@sha256:0000000000000000000000000000000000000000000000000000000000000001'

@test "update from a tag compose to a digest compose keeps rollback working" {
  BUNDLE_COMPOSE="$DIGEST_COMPOSE" make_bundle v1.0.0-rc.2 new2222
  STUB_UP_FAIL=new2222 run_update
  [ "$status" -eq 3 ]
  [[ "$output" == *UPDATE_ROLLED_BACK* ]]
  [ "$(env_of VIGIA_VERSION)" = old1111 ]
  [ "$(env_of VIGIA_RELEASE)" = v1.0.0-rc.0 ]
  [ "$(cat "$VIGIA_DIR/docker-compose.yml")" = compose-v1 ]
  [ "$(grep -c " up -d" "$STUB_LOG")" -eq 2 ]
}

@test "update from a digest compose to a digest compose keeps rollback working" {
  echo "$DIGEST_COMPOSE" | sed 's/new2222/old1111/' >"$VIGIA_DIR/docker-compose.yml"
  BUNDLE_COMPOSE="$DIGEST_COMPOSE" make_bundle v1.0.0-rc.3 new2222
  STUB_UP_FAIL=new2222 run_update
  [ "$status" -eq 3 ]
  grep -q 'vigia-api:old1111@sha256:' "$VIGIA_DIR/docker-compose.yml"
  [ "$(env_of VIGIA_RELEASE)" = v1.0.0-rc.0 ]
}
