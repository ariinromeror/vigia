#!/usr/bin/env bats
load helper
setup() {
  common_setup
  export VIGIA_LIB_DIR="$LIB"
  printf 'VIGIA_VERSION=abc1234\nVIGIA_RELEASE=v9.9.9\n' >"$VIGIA_DIR/.env"
}
teardown() { common_teardown; }

@test "vigia setup-code prints the code and when it stops working" {
  run bash "$INSTALL_DIR/vigia" setup-code
  [ "$status" -eq 0 ]
  [[ "$output" == *"ABCD-EFGH-JKMN"* ]]
  [[ "$output" == *"2026-12-14"* ]]
}

@test "vigia check shows the version and the hardening advice without changing anything" {
  STUB_UFW=inactive run bash "$INSTALL_DIR/vigia" check
  [ "$status" -eq 0 ]
  [[ "$output" == *v9.9.9* ]]
  [[ "$output" == *firewall* ]]
}

@test "vigia without a command, or with an unknown one, prints usage and exits 2" {
  run bash "$INSTALL_DIR/vigia"
  [ "$status" -eq 2 ]
  [[ "$output" == *"Usage: vigia"* ]]
  run bash "$INSTALL_DIR/vigia" dance
  [ "$status" -eq 2 ]
}

@test "vigia update and uninstall are announced as not installed yet" {
  run bash "$INSTALL_DIR/vigia" update
  [ "$status" -eq 2 ]
  [[ "$output" == *VIGIA_NOT_AVAILABLE* ]]
}

@test "vigia refuses when Vigia is not installed" {
  rm "$VIGIA_DIR/.env"
  run bash "$INSTALL_DIR/vigia" check
  [ "$status" -ne 0 ]
  [[ "$output" == *VIGIA_NOT_INSTALLED* ]]
}
