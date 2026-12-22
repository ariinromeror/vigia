#!/usr/bin/env bats
load helper
setup() {
  common_setup
  export VIGIA_LIB_DIR="$LIB" VIGIA_BIN_DIR="$TMP/bin" VIGIA_SYSTEMD_DIR="$TMP/systemd" VIGIA_SBIN_DIR="$TMP/sbin"
  export VIGIA_BACKUP_DIR="$TMP/backups" VIGIA_HOST_LIB_DIR="$TMP/lib-vigia"
  mkdir -p "$VIGIA_BIN_DIR" "$VIGIA_SYSTEMD_DIR" "$VIGIA_SBIN_DIR" "$VIGIA_BACKUP_DIR" "$VIGIA_DIR"/{lib,releases/v1,updates,certs}
  printf 'VIGIA_VERSION=abc1234\nVIGIA_RELEASE=v1\nVIGIA_MASTER_KEY=keepme\n' >"$VIGIA_DIR/.env"
  echo compose >"$VIGIA_DIR/docker-compose.yml"
  echo vigia >"$VIGIA_BIN_DIR/vigia"
  echo unit >"$VIGIA_SYSTEMD_DIR/vigia-backup.timer"
  echo unit >"$VIGIA_SYSTEMD_DIR/vigia-smart.service"
  echo unit >"$VIGIA_SYSTEMD_DIR/other-thing.service"
  echo run >"$VIGIA_SBIN_DIR/vigia-smart-run"
  mkdir -p "$VIGIA_HOST_LIB_DIR"
  for f in vigia-backup-now.socket vigia-backup-now@.service vigia-images-in-use.socket vigia-images-in-use@.service; do echo unit >"$VIGIA_SYSTEMD_DIR/$f"; done
  echo run >"$VIGIA_HOST_LIB_DIR/backup-now.sh"
  echo run >"$VIGIA_HOST_LIB_DIR/images-in-use.sh"
  echo dump >"$VIGIA_BACKUP_DIR/old.age"
  echo data >"$VIGIA_STATE_DIR/smart.json"
}
teardown() { common_teardown; }

@test "uninstall keeps volumes, env and backups" {
  run bash "$INSTALL_DIR/vigia" uninstall </dev/null
  [ "$status" -eq 0 ]
  grep -q "compose .* down --remove-orphans" "$STUB_LOG"
  ! grep -q " down .*-v" "$STUB_LOG"
  [ "$(cat "$VIGIA_DIR/.env" | head -3 | tail -1)" = VIGIA_MASTER_KEY=keepme ]
  [ -f "$VIGIA_BACKUP_DIR/old.age" ]
  [[ "$output" == *"$VIGIA_DIR/.env"* ]]
  [[ "$output" == *"$VIGIA_BACKUP_DIR"* ]]
}

@test "uninstall removes the Vigia units, the command and the release files" {
  run bash "$INSTALL_DIR/vigia" uninstall </dev/null
  [ ! -e "$VIGIA_BIN_DIR/vigia" ]
  [ ! -e "$VIGIA_SYSTEMD_DIR/vigia-backup.timer" ]
  [ ! -e "$VIGIA_SYSTEMD_DIR/vigia-smart.service" ]
  [ ! -e "$VIGIA_SBIN_DIR/vigia-smart-run" ]
  [ ! -e "$VIGIA_DIR/releases" ]
  [ ! -e "$VIGIA_DIR/docker-compose.yml" ]
  [ -f "$VIGIA_SYSTEMD_DIR/other-thing.service" ]
  grep -q "systemctl disable --now vigia-backup.timer" "$STUB_LOG"
}

@test "uninstall removes the repairs sockets, their services and their scripts" {
  run bash "$INSTALL_DIR/vigia" uninstall </dev/null
  [ "$status" -eq 0 ]
  for f in vigia-backup-now.socket vigia-backup-now@.service vigia-images-in-use.socket vigia-images-in-use@.service; do
    [ ! -e "$VIGIA_SYSTEMD_DIR/$f" ]
  done
  [ ! -e "$VIGIA_HOST_LIB_DIR/backup-now.sh" ]
  [ ! -e "$VIGIA_HOST_LIB_DIR/images-in-use.sh" ]
  grep -q "systemctl disable --now vigia-backup-now.socket" "$STUB_LOG"
  grep -q "systemctl disable --now vigia-images-in-use.socket" "$STUB_LOG"
  [ -f "$VIGIA_SYSTEMD_DIR/other-thing.service" ]
}

@test "uninstall never touches docker itself or tailscale" {
  run bash "$INSTALL_DIR/vigia" uninstall </dev/null
  ! grep -q "tailscale" "$STUB_LOG"
  ! grep -q "docker.service\|systemctl .* docker" "$STUB_LOG"
  ! grep -q "docker system\|docker rmi\|docker volume" "$STUB_LOG"
}

@test "uninstall needs root" {
  VIGIA_EUID=1000 run bash "$INSTALL_DIR/vigia" uninstall </dev/null
  [ "$status" -ne 0 ]
  [[ "$output" == *UNINSTALL_NOT_ROOT* ]]
}

@test "purge asks for the exact phrase and changes nothing otherwise" {
  run bash "$INSTALL_DIR/vigia" uninstall --purge <<<"delete it all"
  [ "$status" -ne 0 ]
  [[ "$output" == *UNINSTALL_NOT_CONFIRMED* ]]
  [ -f "$VIGIA_DIR/.env" ]
  [ -f "$VIGIA_BACKUP_DIR/old.age" ]
  [ -f "$VIGIA_BIN_DIR/vigia" ]
  ! grep -q " down " "$STUB_LOG"
}

@test "purge with the exact phrase deletes volumes, env, state and backups" {
  run bash "$INSTALL_DIR/vigia" uninstall --purge <<<"delete everything"
  [ "$status" -eq 0 ]
  grep -q " down --remove-orphans --volumes" "$STUB_LOG"
  [ ! -e "$VIGIA_DIR" ]
  [ ! -e "$VIGIA_BACKUP_DIR" ]
  [ ! -e "$VIGIA_STATE_DIR" ]
  [ ! -e "$VIGIA_BIN_DIR/vigia" ]
}

@test "purge refuses a dangerous folder" {
  VIGIA_DIR=/ run bash "$INSTALL_DIR/vigia" uninstall --purge <<<"delete everything"
  [ "$status" -ne 0 ]
}

@test "uninstall refuses an unknown option" {
  run bash "$INSTALL_DIR/vigia" uninstall --wipe </dev/null
  [ "$status" -eq 2 ]
}
