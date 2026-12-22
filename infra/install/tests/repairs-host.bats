#!/usr/bin/env bats
load helper
HOST="$BATS_TEST_DIRNAME/../../host/repairs"
setup() { common_setup; }
teardown() { common_teardown; }

# --- backup-now.sh: starts the backup or says it is already running -------------------------

@test "backup-now says busy while a backup is running and does not start another" {
  STUB_UNIT_STATE=activating run bash "$HOST/backup-now.sh"
  [ "$status" -eq 0 ]
  [ "$output" = '{"result":"busy"}' ]
  ! grep -q "systemctl start" "$STUB_LOG"
}

@test "backup-now says busy for a backup that is active too" {
  STUB_UNIT_STATE=active run bash "$HOST/backup-now.sh"
  [ "$output" = '{"result":"busy"}' ]
  ! grep -q "systemctl start" "$STUB_LOG"
}

@test "backup-now starts the backup without waiting for it" {
  run bash "$HOST/backup-now.sh"
  [ "$status" -eq 0 ]
  [ "$output" = '{"result":"started"}' ]
  grep -q "systemctl start --no-block vigia-backup.service" "$STUB_LOG"
}

@test "backup-now says failed when the backup cannot be started" {
  STUB_START_FAIL=1 run bash "$HOST/backup-now.sh"
  [ "$output" = '{"result":"failed"}' ]
}

@test "backup-now does not read what it is sent" {
  run bash -c 'echo "start something else" | bash "$0"' "$HOST/backup-now.sh"
  [ "$output" = '{"result":"started"}' ]
  [ "$(grep -c 'systemctl' "$STUB_LOG")" -eq 2 ]
}

# --- images-in-use.sh: only reads, says which images the versions use ----------------------

compose_with() { printf 'services:\n%s\n' "$1" >"$2"; }
inuse() { VIGIA_DIR="$VIGIA_DIR" bash "$HOST/images-in-use.sh"; }

@test "images-in-use lists the images of a compose file pinned by digest" {
  compose_with '  db:
    image: postgres:18.7-alpine@sha256:0115267ab5a509022df9319c77be365cef335adb71556c75f60f5360ee247e71' "$VIGIA_DIR/docker-compose.yml"
  run inuse
  [ "$status" -eq 0 ]
  [ "$output" = '{"refs":["postgres:18.7-alpine@sha256:0115267ab5a509022df9319c77be365cef335adb71556c75f60f5360ee247e71"],"complete":true}' ]
}

@test "images-in-use fills in the installed version and the previous one" {
  printf 'VIGIA_VERSION=new2222\n' >"$VIGIA_DIR/.env"
  compose_with '  api:
    image: ghcr.io/ariinromeror/vigia-api:${VIGIA_VERSION}
  backup:
    image: ghcr.io/ariinromeror/vigia-backup:${VIGIA_VERSION}' "$VIGIA_DIR/docker-compose.yml"
  mkdir -p "$VIGIA_DIR/updates/previous"
  compose_with '  api:
    image: ghcr.io/ariinromeror/vigia-api:${VIGIA_VERSION}
  restore-db:
    image: ghcr.io/ariinromeror/vigia-restore-db:${VIGIA_VERSION}' "$VIGIA_DIR/updates/previous/docker-compose.yml"
  echo old1111 >"$VIGIA_DIR/updates/previous/version"
  run inuse
  [ "$output" = '{"refs":["ghcr.io/ariinromeror/vigia-api:new2222","ghcr.io/ariinromeror/vigia-backup:new2222","ghcr.io/ariinromeror/vigia-api:old1111","ghcr.io/ariinromeror/vigia-restore-db:old1111"],"complete":true}' ]
}

@test "images-in-use is not complete when the previous version is not written down" {
  printf 'VIGIA_VERSION=new2222\n' >"$VIGIA_DIR/.env"
  compose_with '  api:
    image: ghcr.io/ariinromeror/vigia-api:${VIGIA_VERSION}' "$VIGIA_DIR/docker-compose.yml"
  mkdir -p "$VIGIA_DIR/updates/previous"
  compose_with '  api:
    image: ghcr.io/ariinromeror/vigia-api:${VIGIA_VERSION}' "$VIGIA_DIR/updates/previous/docker-compose.yml"
  run inuse
  [[ "$output" == *'"complete":false'* ]]
  [[ "$output" == *'vigia-api:new2222'* ]]
}

@test "images-in-use is complete when there is no previous version at all" {
  printf 'VIGIA_VERSION=new2222\n' >"$VIGIA_DIR/.env"
  compose_with '  api:
    image: ghcr.io/ariinromeror/vigia-api:${VIGIA_VERSION}' "$VIGIA_DIR/docker-compose.yml"
  run inuse
  [ "$output" = '{"refs":["ghcr.io/ariinromeror/vigia-api:new2222"],"complete":true}' ]
}

@test "images-in-use drops a line that is not an image name and says it is not complete" {
  compose_with '  evil:
    image: $(rm -rf /)
  ok:
    image: postgres:16' "$VIGIA_DIR/docker-compose.yml"
  run inuse
  [ "$output" = '{"refs":["postgres:16"],"complete":false}' ]
  [ -d "$VIGIA_DIR" ]
}

@test "images-in-use is not complete when a variable stays unresolved" {
  compose_with '  api:
    image: ghcr.io/ariinromeror/vigia-api:${VIGIA_VERSION}' "$VIGIA_DIR/docker-compose.yml"
  run inuse
  [ "$output" = '{"refs":[],"complete":false}' ]
}

@test "images-in-use is not complete without a compose file" {
  run inuse
  [ "$output" = '{"refs":[],"complete":false}' ]
}

@test "images-in-use changes nothing" {
  printf 'VIGIA_VERSION=new2222\n' >"$VIGIA_DIR/.env"
  compose_with '  a:
    image: postgres:16' "$VIGIA_DIR/docker-compose.yml"
  before="$(find "$VIGIA_DIR" -type f -exec sha256sum {} + | sort)"
  inuse >/dev/null
  [ "$(find "$VIGIA_DIR" -type f -exec sha256sum {} + | sort)" = "$before" ]
}

# --- the units: what each socket and service may do ---------------------------------------

@test "both sockets are one connection at a time, for the docker group only" {
  for name in vigia-backup-now vigia-images-in-use; do
    grep -qx "Accept=yes" "$HOST/$name.socket"
    grep -qx "SocketGroup=docker" "$HOST/$name.socket"
    grep -qx "SocketMode=0660" "$HOST/$name.socket"
    grep -qx "MaxConnections=1" "$HOST/$name.socket"
    grep -qx "ListenStream=/run/vigia/${name#vigia-}.sock" "$HOST/$name.socket"
  done
}

@test "neither service reads what it is sent, and both are shut in" {
  for name in vigia-backup-now vigia-images-in-use; do
    grep -qx "StandardInput=null" "$HOST/$name@.service"
    grep -qx "StandardOutput=socket" "$HOST/$name@.service"
    grep -qx "NoNewPrivileges=yes" "$HOST/$name@.service"
    grep -qx "PrivateNetwork=yes" "$HOST/$name@.service"
    grep -qx "TimeoutStartSec=15" "$HOST/$name@.service"
  done
}

@test "the images service can only read /opt/vigia" {
  grep -qx "ProtectSystem=strict" "$HOST/vigia-images-in-use@.service"
  grep -qx "ReadOnlyPaths=/opt/vigia" "$HOST/vigia-images-in-use@.service"
}

# --- install-repairs.sh ---------------------------------------------------------------------

install_repairs() {
  VIGIA_SYSTEMD_DIR="$TMP/systemd" VIGIA_HOST_LIB_DIR="$TMP/lib-vigia" bash "$HOST/install-repairs.sh"
}

@test "install-repairs puts the scripts and units in place and starts both sockets" {
  run install_repairs
  [ "$status" -eq 0 ]
  [ -x "$TMP/lib-vigia/backup-now.sh" ]
  [ -x "$TMP/lib-vigia/images-in-use.sh" ]
  for f in vigia-backup-now.socket vigia-backup-now@.service vigia-images-in-use.socket vigia-images-in-use@.service; do
    [ -f "$TMP/systemd/$f" ]
  done
  grep -q "systemctl enable --now vigia-backup-now.socket" "$STUB_LOG"
  grep -q "systemctl enable --now vigia-images-in-use.socket" "$STUB_LOG"
}

@test "install-repairs can run again" {
  install_repairs
  run install_repairs
  [ "$status" -eq 0 ]
}

@test "install-repairs needs root" {
  VIGIA_EUID=1000 run install_repairs
  [ "$status" -ne 0 ]
  [[ "$output" == *"run it as root"* ]]
}
