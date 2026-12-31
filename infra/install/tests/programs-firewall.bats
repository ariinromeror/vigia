#!/usr/bin/env bats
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
check() { run bash "$HOST/firewall-check.sh"; }
live() { echo "$STUB_NFT_STATE/live"; }
load_table() { cp "$HOST/programs.nft" "$(live)"; }
loaded() { grep -q '^nft -f ' "$STUB_LOG"; }
line_of() { grep -n -m1 "$1" "$STUB_LOG" | cut -d: -f1; }

@test "check is ok when the live table is the file" {
  load_table
  check
  [ "$status" -eq 0 ]
  [ "$output" = FIREWALL_OK ]
  grep -q '^unshare -n' "$STUB_LOG"
}

@test "check fails when one rule is gone" {
  load_table
  sed -i '/oifname "tailscale0"/d' "$(live)"
  check
  [ "$status" -eq 1 ]
  [[ "$output" == *FIREWALL_RULES_MISSING* ]]
}

@test "check fails when the table is gone" {
  check
  [ "$status" -eq 1 ]
  [[ "$output" == *FIREWALL_RULES_MISSING* ]]
}

@test "check fails when the table that marks bridged traffic is gone" {
  load_table
  sed -i '/^table bridge vigia_programs {$/,/^}$/d' "$(live)"
  check
  [ "$status" -eq 1 ]
  [[ "$output" == *FIREWALL_RULES_MISSING* ]]
}

@test "traffic inside one program network is let through before any drop" {
  local nft="$HOST/programs.nft" mark=0x01000000
  grep -qF "meta ibrname \"vg*\" meta mark set meta mark or $mark" "$nft"
  local accept drop
  accept="$(grep -n -m1 -F "iifname \"vg*\" oifname \"vg*\" meta mark and $mark == $mark accept" "$nft" | cut -d: -f1)"
  drop="$(grep -n -m1 -F "ip daddr 10.201.0.0/16 counter drop" "$nft" | cut -d: -f1)"
  [ "$accept" -lt "$drop" ]
}

@test "a packet with an address of another network is dropped before anything lets it out" {
  # Docker's own rules also stop it on an --internal network; the table must not need them.
  local chain own established
  chain="$(sed -n '/table inet/,$p' "$HOST/programs.nft" | sed -n '/chain forward {/,/}/p')"
  own="$(grep -n -m1 -F 'iifname "vg*" fib saddr . iif oif missing counter drop' <<<"$chain" | cut -d: -f1)"
  established="$(grep -n -m1 -F 'ct state established,related accept' <<<"$chain" | cut -d: -f1)"
  [ -n "$own" ]
  [ "$own" -lt "$established" ]
}

@test "check fails when it cannot compare" {
  load_table
  STUB_UNSHARE_FAIL=1 check
  [ "$status" -eq 1 ]
  [[ "$output" == *FIREWALL_RULES_MISSING* ]]
  [[ "$output" != *FIREWALL_OK* ]]
}

@test "apply loads the table and checks it" {
  apply
  [ "$status" -eq 0 ]
  [[ "$output" == *FIREWALL_OK* ]]
  cmp "$(live)" "$HOST/programs.nft"
  ! grep -qE '^(systemd-run|systemctl) ' "$STUB_LOG"
}

@test "apply needs root" {
  VIGIA_EUID=1000 apply
  [ "$status" -eq 1 ]
  [[ "$output" == *FIREWALL_NOT_ROOT* ]]
  ! loaded
}

@test "apply refuses a range already in use" {
  STUB_ROUTES="10.201.5.0/24 dev wg0 scope link" apply --trial
  [ "$status" -eq 1 ]
  [[ "$output" == *FIREWALL_RANGE_IN_USE* ]]
  ! loaded
  ! grep -q '^systemd-run' "$STUB_LOG"
}

@test "apply does not count the routes of the program networks" {
  STUB_ROUTES="10.201.64.0/27 dev vgo-a proto kernel scope link src 10.201.64.1" apply
  [ "$status" -eq 0 ]
}

@test "apply refuses a file nft rejects and changes nothing" {
  STUB_NFT_REJECT=1 apply --trial
  [ "$status" -eq 1 ]
  [[ "$output" == *FIREWALL_RULES_REJECTED* ]]
  ! loaded
  [ ! -e "$(live)" ]
  ! grep -q '^systemd-run' "$STUB_LOG"
}

@test "the service loads the file before docker, checks it and never removes it" {
  local unit="$HOST/vigia-programs-firewall.service"
  grep -qx "Before=docker.service" "$unit"
  grep -qx "ExecStart=/usr/sbin/nft -f /usr/local/lib/vigia/programs.nft" "$unit"
  grep -qx "ExecStartPost=/usr/local/lib/vigia/firewall-check.sh" "$unit"
  grep -qx "RemainAfterExit=yes" "$unit"
  ! grep -q "^ExecStop" "$unit"
}

@test "install-programs copies the firewall pieces and loads nothing" {
  export VIGIA_SYSTEMD_DIR="$TMP/systemd" VIGIA_HOST_LIB_DIR="$TMP/lib-vigia"
  run bash "$HOST/install-programs.sh"
  [ "$status" -eq 0 ]
  [ -x "$VIGIA_HOST_LIB_DIR/firewall-apply.sh" ]
  [ -x "$VIGIA_HOST_LIB_DIR/firewall-check.sh" ]
  [ -f "$VIGIA_HOST_LIB_DIR/programs.nft" ]
  [ -f "$VIGIA_SYSTEMD_DIR/vigia-programs-firewall.service" ]
  ! grep -q '^nft ' "$STUB_LOG"
  ! grep -q 'vigia-programs-firewall' "$STUB_LOG"
}

@test "uninstall removes the unit and says the table goes at the next restart" {
  export VIGIA_LIB_DIR="$LIB" VIGIA_BIN_DIR="$TMP/bin" VIGIA_SYSTEMD_DIR="$TMP/systemd" VIGIA_SBIN_DIR="$TMP/sbin"
  export VIGIA_BACKUP_DIR="$TMP/backups" VIGIA_HOST_LIB_DIR="$TMP/lib-vigia"
  mkdir -p "$VIGIA_BIN_DIR" "$VIGIA_SYSTEMD_DIR" "$VIGIA_HOST_LIB_DIR"
  printf 'VIGIA_VERSION=abc1234\n' >"$VIGIA_DIR/.env"
  echo compose >"$VIGIA_DIR/docker-compose.yml"
  echo unit >"$VIGIA_SYSTEMD_DIR/vigia-programs-firewall.service"
  local f
  for f in firewall-apply.sh firewall-check.sh programs.nft; do echo x >"$VIGIA_HOST_LIB_DIR/$f"; done
  run bash "$INSTALL_DIR/vigia" uninstall </dev/null
  [ "$status" -eq 0 ]
  [ ! -e "$VIGIA_SYSTEMD_DIR/vigia-programs-firewall.service" ]
  for f in firewall-apply.sh firewall-check.sh programs.nft; do [ ! -e "$VIGIA_HOST_LIB_DIR/$f" ]; done
  grep -q "systemctl disable vigia-programs-firewall.service" "$STUB_LOG"
  ! grep -q '^nft ' "$STUB_LOG"
  [[ "$output" == *"until the next restart"* ]]
}
