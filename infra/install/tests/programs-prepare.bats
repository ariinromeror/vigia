#!/usr/bin/env bats
# Preparing a server, and what update and uninstall do with a prepared one.
load helper
HOST="$BATS_TEST_DIRNAME/../../host/programs"

setup() {
  common_setup
  export VIGIA_HOST_LIB_DIR="$TMP/lib-vigia" VIGIA_SYSTEMD_DIR="$TMP/systemd"
  export VIGIA_LIB_DIR="$LIB" VIGIA_BIN_DIR="$TMP/bin" VIGIA_SBIN_DIR="$TMP/sbin" VIGIA_BACKUP_DIR="$TMP/backups"
  CONF="$VIGIA_CONF_DIR/programs.conf"
  # The real folder, with the two checks faked: they have their own tests.
  cp -r "$HOST" "$TMP/programs"
  local check
  for check in firewall-check disk; do
    printf '#!/usr/bin/env bash\nexit "${STUB_%s_EXIT-0}"\n' "$(tr 'a-z-' 'A-Z_' <<<"$check")" >"$TMP/programs/$check.sh"
  done
}
teardown() { common_teardown; }

prepare() { run bash "$TMP/programs/prepare-programs.sh" "${1-someone}" "${2-12345}"; }

@test "prepare refuses without the firewall or the disk" {
  STUB_FIREWALL_CHECK_EXIT=1 prepare
  [ "$status" -ne 0 ]
  [[ "$output" == *PREPARE_FIREWALL* ]]
  STUB_DISK_EXIT=1 prepare
  [ "$status" -ne 0 ]
  [[ "$output" == *PREPARE_DISK* ]]
  [ ! -e "$VIGIA_CONF_DIR" ]
  [ ! -e "$VIGIA_SYSTEMD_DIR/vigia-installer.socket" ]
}

@test "prepare makes the configuration and the folders and installs the pieces" {
  prepare
  [ "$status" -eq 0 ]
  grep -qx OWNER_LOGIN=someone "$CONF"
  grep -qx OWNER_ID=12345 "$CONF"
  [ "$(stat -c %a "$CONF")" = 644 ]
  [ "$(stat -c %a "$VIGIA_CONF_DIR/installer")" = 700 ]
  [ "$(stat -c %a "$VIGIA_STATE_DIR/installer")" = 700 ]
  [ "$(stat -c %a "$VIGIA_STATE_DIR/programs")" = 755 ]
  [ -x "$VIGIA_HOST_LIB_DIR/installer-run.sh" ]
  [ -x "$VIGIA_HOST_LIB_DIR/installer-ask.py" ]
  [ -x "$VIGIA_HOST_LIB_DIR/installer-code.sh" ]
  [ -f "$VIGIA_SYSTEMD_DIR/vigia-installer@.service" ]
  grep -qx "systemctl enable --now vigia-installer.socket" "$STUB_LOG"
}

@test "prepare keeps a programs.conf that already exists" {
  mkdir -p "$VIGIA_CONF_DIR"
  printf 'OWNER_LOGIN=first\nOWNER_ID=1\nMEMORY_TOTAL_MB=900\n' >"$CONF"
  prepare
  [ "$status" -eq 0 ]
  grep -qx OWNER_LOGIN=first "$CONF"
  grep -qx MEMORY_TOTAL_MB=900 "$CONF"
  ! grep -q someone "$CONF"
}

@test "prepare refuses an owner the installer could not read, and needs root" {
  prepare 'bad name' 1
  [[ "$output" == *PREPARE_USAGE* ]]
  prepare someone 12a
  [[ "$output" == *PREPARE_USAGE* ]]
  VIGIA_EUID=1000 prepare
  [[ "$output" == *PREPARE_NOT_ROOT* ]]
  [ ! -e "$CONF" ]
}

@test "an update installs these pieces only on a prepared server" {
  local src="$TMP/host" script
  for script in facts/install-facts.sh journal/install-journal.sh smart/install-smart.sh install-backup-timer.sh programs/install-programs.sh; do
    mkdir -p "$(dirname "$src/$script")"
    echo "echo '$script' >>\"\$STUB_LOG\"" >"$src/$script"
  done
  run_lib host-units install_host_units "$src" cloudflare
  [ "$status" -eq 0 ]
  ! grep -q install-programs "$STUB_LOG"
  mkdir -p "$VIGIA_CONF_DIR" && : >"$CONF"
  run_lib host-units install_host_units "$src" cloudflare
  [ "$status" -eq 0 ]
  grep -qx programs/install-programs.sh "$STUB_LOG"
}

# A prepared server with Vigia on it.
prepared() {
  prepare
  mkdir -p "$VIGIA_BIN_DIR" "$VIGIA_BACKUP_DIR"
  echo compose >"$VIGIA_DIR/docker-compose.yml"
  echo VIGIA_VERSION=abc1234 >"$VIGIA_DIR/.env"
  echo KEY >"$VIGIA_CONF_DIR/installer/code.key"
}

@test "uninstall removes the socket and keeps the key" {
  prepared
  run bash "$INSTALL_DIR/vigia" uninstall </dev/null
  [ "$status" -eq 0 ]
  # Without the profile, compose leaves the installer's network behind.
  grep -q "compose .*--profile installer down --remove-orphans" "$STUB_LOG"
  local f
  for f in vigia-installer.socket vigia-installer@.service; do [ ! -e "$VIGIA_SYSTEMD_DIR/$f" ]; done
  for f in installer-run.sh installer-ask.py installer-code.sh; do [ ! -e "$VIGIA_HOST_LIB_DIR/$f" ]; done
  grep -qx "systemctl disable --now vigia-installer.socket" "$STUB_LOG"
  [ "$(cat "$VIGIA_CONF_DIR/installer/code.key")" = KEY ]
  [[ "$output" == *"$VIGIA_CONF_DIR"* ]]
  [[ "$output" == *"disk of the programs"* ]]
}

@test "purge removes the key too and says the disk stays" {
  prepared
  run bash "$INSTALL_DIR/vigia" uninstall --purge <<<"delete everything"
  [ "$status" -eq 0 ]
  [ ! -e "$VIGIA_CONF_DIR" ]
  [[ "$output" == *"disk of the programs"* ]]
}

@test "prepare refuses a firewall that boot would not load" {
  STUB_NOT_ENABLED=1 prepare
  [ "$status" -ne 0 ]
  [[ "$output" == *PREPARE_FIREWALL*--confirm* ]]
  [ ! -e "$CONF" ]
}
