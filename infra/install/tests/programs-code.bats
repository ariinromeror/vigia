#!/usr/bin/env bats
# installer-code.sh: the enrolment of the installer's own code, run by hand on the server.
load helper
HOST="$BATS_TEST_DIRNAME/../../host/programs"

setup() {
  common_setup
  mkdir -p "$VIGIA_CONF_DIR/installer" "$VIGIA_STATE_DIR/installer"
}
teardown() { common_teardown; }

code() { run bash "$HOST/installer-code.sh" "$@"; }
ran() { grep -m1 '^docker run ' "$STUB_LOG"; }

@test "installer-code refuses without root" {
  VIGIA_EUID=1000 code new
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALLER_CODE_NOT_ROOT* ]]
  [ ! -s "$STUB_LOG" ]
}

@test "installer-code takes only its four orders" {
  local args
  for args in "" "show" "new extra"; do
    # shellcheck disable=SC2086
    code $args
    [ "$status" -ne 0 ]
    [[ "$output" == *INSTALLER_CODE_USAGE* ]]
  done
  [ ! -s "$STUB_LOG" ]
}

@test "a server that was not prepared is refused by name" {
  rm -r "$VIGIA_CONF_DIR/installer"
  code new
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALLER_CODE_NOT_PREPARED* ]]
  [ ! -s "$STUB_LOG" ]
}

@test "the container has no network" {
  code new
  [ "$status" -eq 0 ]
  local flag
  for flag in "--rm" "-i" "--network none" "--read-only" "--cap-drop ALL" "--security-opt no-new-privileges"; do
    [[ " $(ran) " == *" $flag "* ]] || { echo "missing $flag"; return 1; }
  done
}

@test "the container output is never written to a log of the server" {
  code new
  [[ " $(ran) " == *" --log-driver none "* ]]
}

@test "the container gets the two folders of the key and nothing else" {
  code new
  [[ "$(ran)" == *"-v $VIGIA_CONF_DIR/installer:/etc/vigia/installer -v $VIGIA_STATE_DIR/installer:/state "* ]]
  [ "$(ran | grep -o -- ' -v \| --volume \| --mount ' | wc -l)" -eq 2 ]
}

@test "the order reaches the enrolment entry of the installer image of this version" {
  STUB_COMPOSE_IMAGES=registry.example/installer:v9 code confirm
  grep -q -- "--profile installer config --images installer$" "$STUB_LOG"
  [[ "$(ran)" == *"--entrypoint node registry.example/installer:v9 apps/installer/src/enroll/enroll-main.ts confirm" ]]
}

@test "the enrolment holds the lock of the code while its container runs" {
  STUB_LOCK_DIR="$VIGIA_STATE_DIR/installer" code confirm
  [ "$(cat "$STUB_LOG.lock")" = held ]
}

@test "the enrolment does not touch the code while a job of the socket is running" {
  exec 8<"$VIGIA_STATE_DIR/installer"
  flock 8
  VIGIA_LOCK_WAIT=0 code confirm
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALLER_CODE_BUSY* ]]
  run ran
  [ "$status" -ne 0 ]
}

@test "without an image reference nothing is run" {
  STUB_COMPOSE_IMAGES="" code new
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALLER_CODE_NO_IMAGE* ]]
  run ran
  [ "$status" -ne 0 ]
}
