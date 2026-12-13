#!/usr/bin/env bats
load helper
setup() { common_setup; }
teardown() { common_teardown; }

@test "preflight fails with INSTALL_TAILSCALE_DOWN when tailscale has no ip" {
  STUB_TS_IP= run_lib preflight run_preflight
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_TAILSCALE_DOWN* ]]
}

@test "preflight explains INSTALL_TS_HTTPS_OFF" {
  STUB_TS_HTTPS=off run_lib preflight check_ts_https
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_TS_HTTPS_OFF* ]]
  [[ "$output" == *"HTTPS Certificates"* ]]
}

@test "ts https check passes when the tailnet has HTTPS and gives the name" {
  run_lib preflight ts_cert_domain
  [ "$status" -eq 0 ]
  [ "$output" = "box.tail1234.ts.net" ]
}
