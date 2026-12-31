#!/usr/bin/env bats
load helper
HOST="$BATS_TEST_DIRNAME/../../host/programs"

setup() {
  common_setup
  export STUB_STATE="$TMP/disk" VIGIA_FSTAB="$TMP/fstab" VIGIA_PROGRAMS_DIR="$TMP/vigia-programs"
  mkdir -p "$STUB_STATE"
  printf '/dev/disk/by-uuid/abc / ext4 defaults 0 1\n' >"$VIGIA_FSTAB"
  cp "$VIGIA_FSTAB" "$TMP/fstab.original"
}
teardown() { common_teardown; }

disk() { run bash "$HOST/disk.sh" "$@"; }
changed() { grep -qE '^(lvcreate|lvremove|mkfs|mount|umount|systemctl) ' "$STUB_LOG"; }
untouched() { cmp "$VIGIA_FSTAB" "$TMP/fstab.original"; }

@test "plan changes nothing" {
  disk plan
  [ "$status" -eq 0 ]
  [[ "$output" == *ubuntu-vg*"100 GB"*vigia-programs*"40 GB"* ]]
  ! changed
  untouched
  [ ! -e "$VIGIA_PROGRAMS_DIR" ]
}

@test "create makes the volume, mounts it and checks it" {
  disk create
  [ "$status" -eq 0 ]
  [[ "$output" == *PROGRAMS_DISK_OK* ]]
  grep -q "^lvcreate -n vigia-programs -L 40G ubuntu-vg$" "$STUB_LOG"
  grep -q "^mkfs.ext4 .*/dev/ubuntu-vg/vigia-programs$" "$STUB_LOG"
  [ "$(stat -c %a "$VIGIA_PROGRAMS_DIR")" = 711 ]
  cmp "$VIGIA_FSTAB.vigia-bak-programs" "$TMP/fstab.original"
}

@test "check works where lvm cannot write its lock, like in the installer's service" {
  disk create
  [ "$status" -eq 0 ]
  STUB_LVS_NO_LOCKS=1 VIGIA_VG= disk check
  [ "$status" -eq 0 ]
  [[ "$output" == *PROGRAMS_DISK_OK* ]]
}

@test "create needs root" {
  VIGIA_EUID=1000 disk create
  [ "$status" -eq 1 ]
  [[ "$output" == *DISK_NOT_ROOT* ]]
  ! changed
}

@test "create refuses with less than 50 GB free" {
  STUB_VG_FREE=$((49 * 1073741824)) disk create
  [ "$status" -eq 1 ]
  [[ "$output" == *DISK_NO_SPACE* ]]
  ! changed
  untouched
}

@test "create refuses a folder with something in it" {
  mkdir -p "$VIGIA_PROGRAMS_DIR"; : >"$VIGIA_PROGRAMS_DIR/x"
  disk create
  [ "$status" -eq 1 ]
  [[ "$output" == *DISK_FOLDER_NOT_EMPTY* ]]
  ! changed
}

@test "create refuses when fstab already uses the folder" {
  printf '/dev/x %s ext4 defaults 0 2\n' "$VIGIA_PROGRAMS_DIR" >>"$VIGIA_FSTAB"
  disk create
  [ "$status" -eq 1 ]
  [[ "$output" == *DISK_FSTAB_TAKEN* ]]
  ! changed
}

@test "create never formats a volume that has data" {
  : >"$STUB_STATE/lv"; : >"$STUB_STATE/fs"
  disk create
  [ "$status" -eq 1 ]
  [[ "$output" == *DISK_NOT_EMPTY* ]]
  ! changed
  untouched
  [ -e "$STUB_STATE/fs" ]
}

@test "create leaves alone an empty volume it did not make" {
  : >"$STUB_STATE/lv"
  disk create
  [ "$status" -eq 1 ]
  [[ "$output" == *DISK_VOLUME_EXISTS* ]]
  ! changed
}

@test "create does not format when blkid cannot look" {
  STUB_BLKID_STATUS=4 disk create
  [ "$status" -eq 1 ]
  [[ "$output" == *DISK_CREATE_FAILED* ]]
  ! grep -q '^mkfs' "$STUB_LOG"
}

@test "create twice is the same as once" {
  disk create
  cp "$VIGIA_FSTAB" "$TMP/fstab.once"
  : >"$STUB_LOG"
  disk create
  [ "$status" -eq 0 ]
  [[ "$output" == *PROGRAMS_DISK_OK* ]]
  ! changed
  cmp "$VIGIA_FSTAB" "$TMP/fstab.once"
}

@test "a failure after lvcreate leaves fstab and the group as they were" {
  local fail
  for fail in STUB_MKFS_FAIL STUB_VERIFY_FAIL STUB_MOUNT_FAIL; do
    export "$fail=1"
    disk create
    unset "$fail"
    [ "$status" -eq 1 ]
    [[ "$output" == *DISK_CREATE_FAILED* ]]
    untouched
    [ ! -e "$STUB_STATE/lv" ]
    [ ! -e "$STUB_STATE/mounted" ]
    [ ! -e "$VIGIA_PROGRAMS_DIR" ]
  done
}

@test "a failed check after mounting is undone too" {
  STUB_MOUNT_OPTIONS=rw,nodev disk create
  [ "$status" -eq 1 ]
  [[ "$output" == *DISK_CREATE_FAILED* ]]
  untouched
  [ ! -e "$STUB_STATE/lv" ]
  [ ! -e "$STUB_STATE/mounted" ]
}

@test "a failed lvcreate removes nothing" {
  STUB_LVCREATE_FAIL=1 disk create
  [ "$status" -eq 1 ]
  [[ "$output" == *DISK_CREATE_FAILED* ]]
  ! grep -q '^lvremove' "$STUB_LOG"
  untouched
}

@test "the fstab line has nofail and noexec" {
  disk create
  grep -qx "/dev/ubuntu-vg/vigia-programs $VIGIA_PROGRAMS_DIR ext4 defaults,nofail,nodev,nosuid,noexec,x-systemd.device-timeout=30s,x-systemd.before=docker.service 0 2" "$VIGIA_FSTAB"
}

@test "check fails when the folder is not a mount" {
  : >"$STUB_STATE/lv"
  disk check
  [ "$status" -eq 1 ]
  [[ "$output" == *PROGRAMS_DISK_MISSING* ]]
}

@test "check fails when an option is missing" {
  : >"$STUB_STATE/lv"; : >"$STUB_STATE/mounted"
  local options
  for options in rw,nosuid,noexec rw,nodev,noexec rw,nodev,nosuid; do
    STUB_MOUNT_OPTIONS="$options" disk check
    [ "$status" -eq 1 ]
    [[ "$output" == *PROGRAMS_DISK_MISSING* ]]
  done
}

@test "check fails for another device or a small one" {
  : >"$STUB_STATE/lv"; : >"$STUB_STATE/mounted"
  STUB_MOUNT_SOURCE=/dev/mapper/ubuntu--vg-ubuntu--lv disk check
  [ "$status" -eq 1 ]
  STUB_MOUNT_SIZE=30000000000 disk check
  [ "$status" -eq 1 ]
  disk check
  [ "$status" -eq 0 ]
}

@test "install-programs copies disk.sh and does not run it" {
  export VIGIA_SYSTEMD_DIR="$TMP/systemd" VIGIA_HOST_LIB_DIR="$TMP/lib-vigia"
  run bash "$HOST/install-programs.sh"
  [ "$status" -eq 0 ]
  [ -x "$VIGIA_HOST_LIB_DIR/disk.sh" ]
  ! grep -qE '^(vgs|lvs|lvcreate) ' "$STUB_LOG"
}

@test "uninstall removes disk.sh and leaves the disk alone" {
  export VIGIA_LIB_DIR="$LIB" VIGIA_BIN_DIR="$TMP/bin" VIGIA_SYSTEMD_DIR="$TMP/systemd" VIGIA_SBIN_DIR="$TMP/sbin"
  export VIGIA_BACKUP_DIR="$TMP/backups" VIGIA_HOST_LIB_DIR="$TMP/lib-vigia"
  mkdir -p "$VIGIA_BIN_DIR" "$VIGIA_SYSTEMD_DIR" "$VIGIA_HOST_LIB_DIR"
  echo run >"$VIGIA_HOST_LIB_DIR/disk.sh"
  printf 'VIGIA_VERSION=abc1234\n' >"$VIGIA_DIR/.env"
  echo compose >"$VIGIA_DIR/docker-compose.yml"
  run bash "$INSTALL_DIR/vigia" uninstall </dev/null
  [ "$status" -eq 0 ]
  [ ! -e "$VIGIA_HOST_LIB_DIR/disk.sh" ]
  ! grep -qE '^(lvremove|umount) ' "$STUB_LOG"
  untouched
}
