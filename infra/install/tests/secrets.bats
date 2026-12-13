#!/usr/bin/env bats
load helper
setup() {
  common_setup
  export VIGIA_DOCKER_GID=998
  export ACME_EMAIL=me@example.com CF_API_TOKEN=cf-token-for-tests
  ENV_FILE="$VIGIA_DIR/.env"
}
teardown() { common_teardown; }

@test "env file is 600 and no secret reaches stdout" {
  run_lib secrets write_env box.tail1234.ts.net 100.64.0.7 cloudflare abc1234 v1.0.0-rc.1
  [ "$status" -eq 0 ]
  [ "$(stat -c %a "$ENV_FILE")" = 600 ]
  for key in VIGIA_MASTER_KEY POSTGRES_PASSWORD VIGIA_GATEKEEPER_SECRET VIGIA_API_DB_PASSWORD VIGIA_BACKUP_DB_PASSWORD CF_API_TOKEN; do
    value="$(grep "^$key=" "$ENV_FILE" | cut -d= -f2-)"
    [ -n "$value" ]
    [[ "$output" != *"$value"* ]]
  done
}

@test "env file holds the settings the compose file needs" {
  run_lib secrets write_env box.tail1234.ts.net 100.64.0.7 tailscale abc1234 v1.0.0-rc.1
  grep -qx 'VIGIA_VERSION=abc1234' "$ENV_FILE"
  grep -qx 'VIGIA_RELEASE=v1.0.0-rc.1' "$ENV_FILE"
  grep -qx 'VIGIA_TLS_MODE=tailscale' "$ENV_FILE"
  grep -qx 'VIGIA_DOMAIN=box.tail1234.ts.net' "$ENV_FILE"
  grep -qx 'VIGIA_TS_IP=100.64.0.7' "$ENV_FILE"
  grep -qx 'VIGIA_DOCKER_GID=998' "$ENV_FILE"
  grep -qx "VIGIA_JOBOPS_DATA_DIR=$VIGIA_STATE_DIR/no-jobops" "$ENV_FILE"
  [ -d "$VIGIA_STATE_DIR/no-jobops" ]
}

@test "write_env refuses with INSTALL_ALREADY_INSTALLED when the env file exists" {
  echo 'VIGIA_MASTER_KEY=keep' >"$ENV_FILE"
  run_lib secrets write_env box 100.64.0.7 tailscale abc1234 v1
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_ALREADY_INSTALLED* ]]
  [ "$(cat "$ENV_FILE")" = "VIGIA_MASTER_KEY=keep" ]
}

@test "add_missing_env fills only what is missing and never changes what exists" {
  printf 'VIGIA_MASTER_KEY=keep\nPOSTGRES_PASSWORD=keep2\n' >"$ENV_FILE"
  chmod 600 "$ENV_FILE"
  run_lib secrets add_missing_env "$ENV_FILE"
  [ "$status" -eq 0 ]
  grep -qx 'VIGIA_MASTER_KEY=keep' "$ENV_FILE"
  grep -qx 'POSTGRES_PASSWORD=keep2' "$ENV_FILE"
  grep -q '^VIGIA_API_DB_PASSWORD=.\{64\}$' "$ENV_FILE"
  [ "$(stat -c %a "$ENV_FILE")" = 600 ]
  [[ "$output" == *"VIGIA_API_DB_PASSWORD"* ]]
}
