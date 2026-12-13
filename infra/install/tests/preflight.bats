#!/usr/bin/env bats
load helper
setup() { common_setup; }
teardown() { common_teardown; }

@test "preflight passes on a healthy server" {
  run_lib preflight run_preflight
  [ "$status" -eq 0 ]
}

@test "preflight fails with INSTALL_NOT_ROOT when not root" {
  VIGIA_EUID=1000 run_lib preflight run_preflight
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_NOT_ROOT* ]]
}

@test "preflight fails with INSTALL_LOW_MEMORY under 1.8 GiB" {
  STUB_MEM_BYTES=1500000000 run_lib preflight run_preflight
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_LOW_MEMORY* ]]
}

@test "preflight warns but goes on with 3 GiB of memory" {
  STUB_MEM_BYTES=3221225472 run_lib preflight run_preflight
  [ "$status" -eq 0 ]
  [[ "$output" == *"warning"*"memory"* ]]
}

@test "preflight fails with INSTALL_LOW_DISK under 10 GiB free" {
  STUB_DF_BYTES=5000000000 run_lib preflight run_preflight
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_LOW_DISK* ]]
}

@test "preflight warns with 15 GiB of disk" {
  STUB_DF_BYTES=16106127360 run_lib preflight run_preflight
  [ "$status" -eq 0 ]
  [[ "$output" == *"warning"*"disk"* ]]
}

@test "unknown os needs --force" {
  printf 'ID=arch\n' >"$VIGIA_OS_RELEASE"
  run_lib preflight run_preflight
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_OS_UNSUPPORTED*--force* ]]
  VIGIA_FORCE=1 run_lib preflight run_preflight
  [ "$status" -eq 0 ]
  [[ "$output" == *untested* ]]
}

@test "an odd Ubuntu release is not an LTS" {
  printf 'ID=ubuntu\nVERSION_ID="25.04"\n' >"$VIGIA_OS_RELEASE"
  run_lib preflight run_preflight
  [[ "$output" == *INSTALL_OS_UNSUPPORTED* ]]
}

@test "Debian 12 and 13 are supported" {
  printf 'ID=debian\nVERSION_ID="12"\n' >"$VIGIA_OS_RELEASE"
  run_lib preflight run_preflight
  [ "$status" -eq 0 ]
}

@test "preflight fails with INSTALL_NO_DOCKER when docker is too old or missing" {
  STUB_DOCKER_VERSION=20.10.0 run_lib preflight run_preflight
  [[ "$output" == *INSTALL_NO_DOCKER* ]]
  STUB_DOCKER_VERSION= run_lib preflight run_preflight
  [[ "$output" == *INSTALL_NO_DOCKER* ]]
}

@test "preflight fails with INSTALL_NO_COMPOSE under compose 2.24" {
  STUB_COMPOSE_VERSION=2.20.1 run_lib preflight run_preflight
  [[ "$output" == *INSTALL_NO_COMPOSE* ]]
}

@test "version_ge compares numbers, not text" {
  run_lib preflight version_ge 2.100.0 2.24
  [ "$status" -eq 0 ]
  run_lib preflight version_ge 2.9.0 2.24
  [ "$status" -ne 0 ]
}

@test "preflight fails with INSTALL_PORT_BUSY when 443 is taken on the tailscale ip" {
  STUB_SS=$'LISTEN 0 4096 100.64.0.7:443 0.0.0.0:*\n' run_lib preflight run_preflight
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_PORT_BUSY* ]]
}

@test "preflight ignores 443 on another address" {
  STUB_SS=$'LISTEN 0 4096 127.0.0.1:443 0.0.0.0:*\n' run_lib preflight run_preflight
  [ "$status" -eq 0 ]
}
