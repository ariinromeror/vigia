#!/usr/bin/env bats
load helper
HOST="$BATS_TEST_DIRNAME/../../host"
setup() { common_setup; }
teardown() { common_teardown; }

@test "smart-run exits 0 when the disk has no SMART" {
  run bash "$HOST/smart/vigia-smart-run"
  [ "$status" -eq 0 ]
  [[ "$output" == *"no SMART"* ]]
  [ ! -e "$VIGIA_STATE_DIR/smart.json" ]
}

@test "smart-run writes smart.json when the disk reports SMART" {
  STUB_SMART=ok run bash "$HOST/smart/vigia-smart-run"
  [ "$status" -eq 0 ]
  grep -q smart_status "$VIGIA_STATE_DIR/smart.json"
}

@test "smart-run still fails when there is no disk at all" {
  STUB_DISK= run bash "$HOST/smart/vigia-smart-run"
  [ "$status" -ne 0 ]
}

write_env_for_cert() { printf 'VIGIA_DOMAIN=box.tail1234.ts.net\nVIGIA_TLS_MODE=tailscale\n' >"$VIGIA_DIR/.env"; }

@test "tls-cert-run writes the certificate and restarts caddy the first time" {
  write_env_for_cert
  run bash "$HOST/tls/vigia-tls-cert-run"
  [ "$status" -eq 0 ]
  [ "$(cat "$VIGIA_DIR/certs/tls.crt")" = CERT ]
  [ "$(stat -c %a "$VIGIA_DIR/certs/tls.key")" = 640 ]
  grep -q "restart caddy" "$STUB_LOG"
}

@test "tls-cert-run restarts caddy only when the certificate changed" {
  write_env_for_cert
  bash "$HOST/tls/vigia-tls-cert-run"
  : >"$STUB_LOG"
  run bash "$HOST/tls/vigia-tls-cert-run"
  [ "$status" -eq 0 ]
  ! grep -q "restart caddy" "$STUB_LOG"
  STUB_CERT_BODY=NEWCERT run bash "$HOST/tls/vigia-tls-cert-run"
  grep -q "restart caddy" "$STUB_LOG"
  [ "$(cat "$VIGIA_DIR/certs/tls.crt")" = NEWCERT ]
}

@test "tls-cert-run does not restart caddy when it is not running yet" {
  write_env_for_cert
  STUB_CADDY_ID= run bash "$HOST/tls/vigia-tls-cert-run"
  [ "$status" -eq 0 ]
  ! grep -q "restart caddy" "$STUB_LOG"
}

@test "tls-cert-run fails with TLS_CERT_FAILED and keeps the old certificate" {
  write_env_for_cert
  bash "$HOST/tls/vigia-tls-cert-run"
  STUB_TS_CERT_FAIL=1 STUB_CERT_BODY=BAD run bash "$HOST/tls/vigia-tls-cert-run"
  [ "$status" -ne 0 ]
  [[ "$output" == *TLS_CERT_FAILED* ]]
  [ "$(cat "$VIGIA_DIR/certs/tls.crt")" = CERT ]
}
