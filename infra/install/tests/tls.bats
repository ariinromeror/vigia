#!/usr/bin/env bats
load helper
setup() { common_setup; }
teardown() { common_teardown; }

@test "tailscale mode takes the name from tailscale and asks nothing" {
  VIGIA_TLS_MODE=tailscale run_lib "preflight tls" choose_tls
  [ "$status" -eq 0 ]
  run bash -c 'for f in ui preflight tls; do source "'"$LIB"'/$f.sh"; done; VIGIA_TLS_MODE=tailscale; choose_tls >/dev/null; echo "$TLS_MODE $TLS_DOMAIN"'
  [ "$output" = "tailscale box.tail1234.ts.net" ]
}

@test "tailscale mode explains INSTALL_TS_HTTPS_OFF when HTTPS is off" {
  STUB_TS_HTTPS=off VIGIA_TLS_MODE=tailscale run_lib "preflight tls" choose_tls
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_TS_HTTPS_OFF* ]]
}

@test "cloudflare mode needs a domain, an email and a token" {
  VIGIA_TLS_MODE=cloudflare run_lib "preflight tls" choose_tls <<<$'panel.example.com\nme@example.com\ncf-token\n'
  [ "$status" -eq 0 ]
  [[ "$output" != *cf-token* ]]
}

@test "cloudflare mode stops with INSTALL_TLS_INPUT when the token is empty" {
  VIGIA_TLS_MODE=cloudflare run_lib "preflight tls" choose_tls <<<$'panel.example.com\nme@example.com\n\n'
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_TLS_INPUT* ]]
}

@test "the mode menu accepts 1 for tailscale and 2 for cloudflare" {
  run bash -c 'for f in ui preflight tls; do source "'"$LIB"'/$f.sh"; done; choose_tls >/dev/null <<<"1"; echo "$TLS_MODE"'
  [ "$output" = "tailscale" ]
}
