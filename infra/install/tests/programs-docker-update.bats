#!/usr/bin/env bats
load helper
HOST="$BATS_TEST_DIRNAME/../../host/programs"
OLD='5:29.10.1-1~ubuntu' NEW='5:29.10.2-1~ubuntu'
UP='web unless-stopped running healthy
db unless-stopped running none
'

setup() {
  common_setup
  export VIGIA_RUN_DIR="$TMP/run" VIGIA_WAIT_S=0
  export STUB_INSTALLED="docker-ce=$OLD docker-ce-cli=$OLD containerd.io=2.2.0-1"
  export STUB_CONTAINERS="$UP"
}
teardown() { common_teardown; }

update() { run bash "$HOST/docker-update.sh"; }
installs() { grep -c '^apt-get .*install' "$STUB_LOG" || true; }

@test "nothing new changes nothing" {
  update
  [ "$status" -eq 0 ]
  [[ "$output" == *DOCKER_UPDATE_NONE* ]]
  [ "$(installs)" -eq 0 ]
}

@test "a new patch version is installed and reported" {
  STUB_CANDIDATES="docker-ce=$NEW docker-ce-cli=$NEW" update
  [ "$status" -eq 0 ]
  [[ "$output" == *"DOCKER_UPDATE_DONE"*"docker-ce $OLD -> $NEW"* ]]
  grep -q "apt-get .*DPkg::Lock::Timeout=300.* install -y --only-upgrade .*docker-ce=$NEW" "$STUB_LOG"
  [ "$(installs)" -eq 1 ]
}

@test "a new major version is left for the owner" {
  STUB_CANDIDATES="docker-ce=5:30.0.0-1 docker-ce-cli=5:30.0.0-1" update
  [ "$status" -eq 0 ]
  [[ "$output" == *"<3>DOCKER_UPDATE_MAJOR"* ]]
  [ "$(installs)" -eq 0 ]
}

@test "a new major version of compose is left for the owner too" {
  STUB_INSTALLED="docker-ce=$OLD docker-compose-plugin=5.8.1-1" \
    STUB_CANDIDATES="docker-ce=$NEW docker-compose-plugin=6.0.0-1" update
  [ "$status" -eq 0 ]
  [[ "$output" == *"<3>DOCKER_UPDATE_MAJOR docker-compose-plugin"* ]]
  [ "$(installs)" -eq 0 ]
}

@test "without network it says so instead of being up to date" {
  STUB_APT_OFFLINE=1 update
  [ "$status" -eq 1 ]
  [[ "$output" == *"<3>DOCKER_UPDATE_APT_FAILED"* ]]
  [[ "$output" != *DOCKER_UPDATE_NONE* ]]
  STUB_APT_OFFLINE=1 STUB_CANDIDATES="docker-ce=$NEW" update
  [ "$(installs)" -eq 0 ]
}

@test "it waits for the backup and gives up as busy" {
  STUB_UNIT_STATE=activating STUB_CANDIDATES="docker-ce=$NEW" update
  [ "$status" -eq 1 ]
  [[ "$output" == *"<3>DOCKER_UPDATE_BUSY"*backup* ]]
  [ "$(installs)" -eq 0 ]
}

@test "a running container with no restart policy is a job in progress" {
  STUB_CONTAINERS="${UP}job no running none
" STUB_CANDIDATES="docker-ce=$NEW" update
  [ "$status" -eq 1 ]
  [[ "$output" == *"DOCKER_UPDATE_BUSY"*job* ]]
  [ "$(installs)" -eq 0 ]
}

@test "a scheduled reboot stops it" {
  mkdir -p "$VIGIA_RUN_DIR/systemd/shutdown"; : >"$VIGIA_RUN_DIR/systemd/shutdown/scheduled"
  STUB_CANDIDATES="docker-ce=$NEW" update
  [ "$status" -eq 1 ]
  [[ "$output" == *"DOCKER_UPDATE_BUSY"*reboot* ]]
  [ "$(installs)" -eq 0 ]
}

@test "a container that does not come back brings the old version back" {
  STUB_CONTAINERS_NEW='web unless-stopped running healthy
' STUB_CANDIDATES="docker-ce=$NEW" update
  [ "$status" -eq 1 ]
  [[ "$output" == *"<3>DOCKER_UPDATE_ROLLED_BACK"*db* ]]
  grep -q "apt-get .* install -y --allow-downgrades .*docker-ce=$OLD" "$STUB_LOG"
  [[ "$output" != *ROLLBACK_FAILED* ]]
}

@test "an unhealthy container counts as not back" {
  STUB_CONTAINERS_NEW='web unless-stopped running unhealthy
db unless-stopped running none
' STUB_CANDIDATES="docker-ce=$NEW" update
  [ "$status" -eq 1 ]
  [[ "$output" == *"DOCKER_UPDATE_ROLLED_BACK"*web* ]]
}

@test "a failed install is rolled back too" {
  STUB_INSTALL_FAIL=1 STUB_CANDIDATES="docker-ce=$NEW" update
  [ "$status" -eq 1 ]
  [[ "$output" == *DOCKER_UPDATE_ROLLED_BACK* ]]
  grep -q -- "--allow-downgrades" "$STUB_LOG"
}

@test "it only touches packages that are installed" {
  STUB_CANDIDATES="docker-ce=$NEW docker-buildx-plugin=9.9 docker-compose-plugin=9.9" update
  [ "$status" -eq 0 ]
  ! grep -q "docker-buildx-plugin\|docker-compose-plugin" <(grep '^apt-get' "$STUB_LOG")
}

@test "install-programs puts the pieces and turns the timer on" {
  export VIGIA_SYSTEMD_DIR="$TMP/systemd" VIGIA_HOST_LIB_DIR="$TMP/lib-vigia"
  run bash "$HOST/install-programs.sh"
  [ "$status" -eq 0 ]
  [ -x "$VIGIA_HOST_LIB_DIR/docker-update.sh" ]
  [ -f "$VIGIA_SYSTEMD_DIR/vigia-docker-update.service" ]
  grep -q "OnCalendar=\*-\*-\* 04:40:00" "$VIGIA_SYSTEMD_DIR/vigia-docker-update.timer"
  grep -q "systemctl enable --now vigia-docker-update.timer" "$STUB_LOG"
}

@test "uninstall removes the docker update pieces" {
  export VIGIA_LIB_DIR="$LIB" VIGIA_BIN_DIR="$TMP/bin" VIGIA_SYSTEMD_DIR="$TMP/systemd" VIGIA_SBIN_DIR="$TMP/sbin"
  export VIGIA_BACKUP_DIR="$TMP/backups" VIGIA_HOST_LIB_DIR="$TMP/lib-vigia"
  mkdir -p "$VIGIA_BIN_DIR" "$VIGIA_SYSTEMD_DIR" "$VIGIA_HOST_LIB_DIR"
  echo unit >"$VIGIA_SYSTEMD_DIR/vigia-docker-update.timer"
  echo unit >"$VIGIA_SYSTEMD_DIR/vigia-docker-update.service"
  echo run >"$VIGIA_HOST_LIB_DIR/docker-update.sh"
  printf 'VIGIA_VERSION=abc1234\n' >"$VIGIA_DIR/.env"
  echo compose >"$VIGIA_DIR/docker-compose.yml"
  run bash "$INSTALL_DIR/vigia" uninstall </dev/null
  [ "$status" -eq 0 ]
  [ ! -e "$VIGIA_SYSTEMD_DIR/vigia-docker-update.timer" ]
  [ ! -e "$VIGIA_SYSTEMD_DIR/vigia-docker-update.service" ]
  [ ! -e "$VIGIA_HOST_LIB_DIR/docker-update.sh" ]
  grep -q "systemctl disable --now vigia-docker-update.timer" "$STUB_LOG"
}

@test "a container that was unhealthy before does not bring the old version back" {
  STUB_CONTAINERS="${UP}sick unless-stopped running unhealthy
" STUB_CANDIDATES="docker-ce=$NEW" update
  [ "$status" -eq 0 ]
  [[ "$output" == *DOCKER_UPDATE_DONE* ]]
  ! grep -q -- "--allow-downgrades" "$STUB_LOG"
}

@test "with nothing new a job in progress raises no alert" {
  STUB_CONTAINERS="${UP}job no running none
" update
  [ "$status" -eq 0 ]
  [[ "$output" == *DOCKER_UPDATE_NONE* ]]
}

@test "the service outlasts the longest wait, install and way back" {
  grep -qx "TimeoutStartSec=90min" "$HOST/vigia-docker-update.service"
}
