#!/usr/bin/env bats
# Trying rules, confirming them and what boot and updates keep of them.
load helper
HOST="$BATS_TEST_DIRNAME/../../host/programs"

setup() {
  common_setup
  export STUB_NFT_STATE="$TMP/nft" VIGIA_RUN_DIR="$TMP"
  export VIGIA_SYSTEMD_DIR="$TMP/systemd" VIGIA_HOST_LIB_DIR="$TMP/lib-vigia"
  mkdir -p "$STUB_NFT_STATE"
}
teardown() { common_teardown; }

apply() { run bash "$HOST/firewall-apply.sh" "$@"; }
live() { echo "$STUB_NFT_STATE/live"; }
load_table() { cp "$HOST/programs.nft" "$(live)"; }
line_of() { grep -n -m1 "$1" "$STUB_LOG" | cut -d: -f1; }

@test "trial schedules the way back before loading" {
  apply --trial
  [ "$status" -eq 0 ]
  grep -qx "systemd-run --quiet --on-active=10min --unit=vigia-programs-firewall-rollback nft delete table inet vigia_programs ; delete table bridge vigia_programs" "$STUB_LOG"
  [ "$(line_of '^systemd-run')" -lt "$(line_of '^nft -f')" ]
  ! grep -q "systemctl enable" "$STUB_LOG"
}

@test "confirm stops the way back and enables the service" {
  load_table
  apply --confirm
  [ "$status" -eq 0 ]
  grep -qx "systemctl enable --now vigia-programs-firewall.service" "$STUB_LOG"
  grep -qx "systemctl stop vigia-programs-firewall-rollback.timer" "$STUB_LOG"
}

@test "confirm does not stop the way back if the check fails" {
  apply --confirm
  [ "$status" -eq 1 ]
  [[ "$output" == *FIREWALL_RULES_MISSING* ]]
  ! grep -q '^systemctl ' "$STUB_LOG"
}

@test "confirm puts in place what boot loads, then enables it" {
  load_table
  apply --confirm
  [ "$status" -eq 0 ]
  cmp "$VIGIA_HOST_LIB_DIR/programs.nft" "$HOST/programs.nft"
  [ -x "$VIGIA_HOST_LIB_DIR/firewall-check.sh" ]
  [ -f "$VIGIA_SYSTEMD_DIR/vigia-programs-firewall.service" ]
  [ "$(line_of 'systemctl daemon-reload')" -lt "$(line_of 'systemctl enable')" ]
}

@test "a trial over a confirmed firewall goes back to the confirmed rules, not to none" {
  mkdir -p "$VIGIA_HOST_LIB_DIR"
  cp "$HOST/programs.nft" "$VIGIA_HOST_LIB_DIR/programs.nft"
  apply --trial
  [ "$status" -eq 0 ]
  grep -qx "systemd-run --quiet --on-active=10min --unit=vigia-programs-firewall-rollback nft -f $VIGIA_RUN_DIR/vigia-programs-firewall.previous.nft" "$STUB_LOG"
}

@test "a trial over rules that were never confirmed removes them" {
  mkdir -p "$VIGIA_HOST_LIB_DIR"
  cp "$HOST/programs.nft" "$VIGIA_HOST_LIB_DIR/programs.nft"
  STUB_NOT_ENABLED=1 apply --trial
  [ "$status" -eq 0 ]
  grep -q "^systemd-run .* nft delete table inet vigia_programs" "$STUB_LOG"
}

@test "install-programs keeps the confirmed rules when the release brings others" {
  mkdir -p "$VIGIA_HOST_LIB_DIR"
  echo "# confirmed" >"$VIGIA_HOST_LIB_DIR/programs.nft"
  run bash "$HOST/install-programs.sh"
  [ "$status" -eq 0 ]
  [ "$(cat "$VIGIA_HOST_LIB_DIR/programs.nft")" = "# confirmed" ]
  [[ "$output" == *"FIREWALL_RULES_PENDING"*"firewall-apply.sh --trial"* ]]
}
