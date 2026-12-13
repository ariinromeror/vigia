#!/usr/bin/env bats
load helper
KEYGEN=$'# created: 2026-12-13T10:00:00Z\n# public key: age1qqqqpublickeyfortests\nAGE-SECRET-KEY-1SECRETPARTFORTESTS9XYZ'
setup() {
  common_setup
  ENV_FILE="$VIGIA_DIR/.env"
  printf 'VIGIA_VERSION=abc1234\n' >"$ENV_FILE"
  chmod 600 "$ENV_FILE"
  export STUB_AGE_KEYGEN="$KEYGEN"
}
teardown() { common_teardown; }

@test "backup key: the private key is shown once and only the public key is stored" {
  run_lib "secrets backup-key" create_backup_key "$ENV_FILE" abc1234 <<<"9XYZ"
  [ "$status" -eq 0 ]
  [ "$(grep -c 'AGE-SECRET-KEY-1SECRETPARTFORTESTS9XYZ' <<<"$output")" -eq 1 ]
  grep -qx 'VIGIA_BACKUP_AGE_RECIPIENT=age1qqqqpublickeyfortests' "$ENV_FILE"
  ! grep -q 'AGE-SECRET-KEY' "$ENV_FILE"
  ! grep -q 'AGE-SECRET-KEY' "$STUB_LOG"
}

@test "backup key: a wrong confirmation asks again and stores nothing until it is right" {
  run_lib "secrets backup-key" create_backup_key "$ENV_FILE" abc1234 <<<$'xxxx\n9XYZ'
  [ "$status" -eq 0 ]
  [[ "$output" == *"do not match"* ]]
  grep -q '^VIGIA_BACKUP_AGE_RECIPIENT=' "$ENV_FILE"
}

@test "backup key: nothing is stored if the confirmation never arrives" {
  run_lib "secrets backup-key" create_backup_key "$ENV_FILE" abc1234 <<<"xxxx"
  [ "$status" -ne 0 ]
  ! grep -q '^VIGIA_BACKUP_AGE_RECIPIENT=' "$ENV_FILE"
}

@test "backup key: an existing recipient is kept and no new key is made" {
  echo 'VIGIA_BACKUP_AGE_RECIPIENT=age1existing' >>"$ENV_FILE"
  run_lib "secrets backup-key" create_backup_key "$ENV_FILE" abc1234
  [ "$status" -eq 0 ]
  grep -qx 'VIGIA_BACKUP_AGE_RECIPIENT=age1existing' "$ENV_FILE"
  ! grep -q "age-keygen" "$STUB_LOG"
}

@test "backup key: INSTALL_BACKUP_KEY when the container gives no key" {
  STUB_AGE_KEYGEN="" run_lib "secrets backup-key" create_backup_key "$ENV_FILE" abc1234
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_BACKUP_KEY* ]]
}
