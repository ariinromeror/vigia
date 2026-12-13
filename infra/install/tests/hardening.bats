#!/usr/bin/env bats
load helper
setup() { common_setup; }
teardown() { common_teardown; }

@test "hardening is silent on a well configured server" {
  run_lib hardening run_hardening
  [ "$status" -eq 0 ]
  [[ "$output" != *warning* ]]
}

@test "hardening warns about ssh passwords and root login" {
  STUB_SSH_PASSWORD=yes STUB_SSH_ROOT=yes run_lib hardening run_hardening
  [ "$status" -eq 0 ]
  [[ "$output" == *"SSH accepts passwords"* ]]
  [[ "$output" == *"SSH allows root"* ]]
  [[ "$output" == *"docs/install.md#hardening"* ]]
}

@test "hardening warns about the firewall and automatic updates" {
  STUB_UFW=inactive run_lib hardening run_hardening
  [[ "$output" == *"firewall"* ]]
  rm "$VIGIA_APT_CONF_DIR/20auto-upgrades"
  run_lib hardening run_hardening
  [[ "$output" == *"automatic updates"* ]]
}

@test "hardening warns about containers listening on every address" {
  STUB_DOCKER_PS=$'other-app\t0.0.0.0:8080->80/tcp\nvigia-api\t127.0.0.1:3000->3000/tcp\n' run_lib hardening run_hardening
  [[ "$output" == *"other-app"* ]]
  [[ "$output" != *"vigia-api"* ]]
}

@test "hardening only warns and changes nothing" {
  before="$(find "$TMP" -type f ! -name stub.log -exec sha256sum {} + | sort)"
  STUB_SSH_PASSWORD=yes STUB_UFW=inactive STUB_DOCKER_PS=$'x\t0.0.0.0:80->80/tcp\n' run_lib hardening run_hardening
  after="$(find "$TMP" -type f ! -name stub.log -exec sha256sum {} + | sort)"
  [ "$before" = "$after" ]
  ! grep -Eq "enable|allow|restart|stop|rm |kill|systemctl|sed -i" "$STUB_LOG"
}
