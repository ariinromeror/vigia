#!/usr/bin/env bats
load helper
KEYGEN=$'# public key: age1qqqqpublickeyfortests\nAGE-SECRET-KEY-1SECRETPARTFORTESTS9XYZ'
REAL_COMPOSE="$BATS_TEST_DIRNAME/../../compose"

setup() {
  common_setup
  rm -rf "$VIGIA_DIR"
  export STUB_AGE_KEYGEN="$KEYGEN" VIGIA_DOCKER_GID=998
  export VIGIA_BIN_DIR="$TMP/bin" VIGIA_COMPOSE_SRC="$TMP/compose-src" VIGIA_HOST_SRC="$TMP/host-src"
  mkdir -p "$VIGIA_BIN_DIR" "$VIGIA_COMPOSE_SRC" "$VIGIA_HOST_SRC"/{facts,journal,smart,tls,repairs}
  cp "$REAL_COMPOSE/docker-compose.yml" "$VIGIA_COMPOSE_SRC/"
  echo 'tailscale-mode' >"$VIGIA_COMPOSE_SRC/Caddyfile.tailscale"
  echo 'cloudflare-mode' >"$VIGIA_COMPOSE_SRC/Caddyfile"
  for s in gen-vapid gen-backup-db-password add-backup-secrets; do
    printf '#!/usr/bin/env bash\necho "%s" >>"%s"\n' "$s" "$STUB_LOG" >"$VIGIA_COMPOSE_SRC/$s.sh"
  done
  for s in facts/install-facts journal/install-journal smart/install-smart install-backup-timer repairs/install-repairs tls/install-tls; do
    printf '#!/usr/bin/env bash\necho "host:%s" >>"%s"\n' "$(basename "$s")" "$STUB_LOG" >"$VIGIA_HOST_SRC/$s.sh"
  done
}
teardown() { common_teardown; }

install_vigia() { run bash "$INSTALL_DIR/setup.sh" --release v9.9.9 --image-tag abc1234 "$@" <<<"9XYZ"; }

@test "setup in tailscale mode installs everything and prints the address and the code" {
  VIGIA_TLS_MODE=tailscale install_vigia
  [ "$status" -eq 0 ]
  [[ "$output" == *"https://box.tail1234.ts.net"* ]]
  [[ "$output" == *"ABCD-EFGH-JKMN"* ]]
  [ "$(stat -c %a "$VIGIA_DIR/.env")" = 600 ]
  [ "$(cat "$VIGIA_DIR/Caddyfile")" = tailscale-mode ]
  [ -f "$VIGIA_DIR/docker-compose.yml" ]
  [ -x "$VIGIA_BIN_DIR/vigia" ]
  [ -f "$VIGIA_DIR/lib/ui.sh" ]
  grep -q "up -d --wait" "$STUB_LOG"
}

@test "setup runs the host installers in order, the repairs sockets before tls, tls last in tailscale mode" {
  VIGIA_TLS_MODE=tailscale install_vigia
  [ "$(grep '^host:' "$STUB_LOG" | tr '\n' ' ')" = "host:install-facts host:install-journal host:install-smart host:install-backup-timer host:install-repairs host:install-tls " ]
}

@test "setup still works with a bundle that has no repairs installer" {
  rm -rf "$VIGIA_HOST_SRC/repairs"
  VIGIA_TLS_MODE=tailscale install_vigia
  [ "$status" -eq 0 ]
  ! grep -q "host:install-repairs" "$STUB_LOG"
}

@test "setup in cloudflare mode uses the cloudflare Caddyfile and no tls timer" {
  VIGIA_TLS_MODE=cloudflare VIGIA_DOMAIN=panel.example.com ACME_EMAIL=me@example.com CF_API_TOKEN=cf-secret-token install_vigia
  [ "$status" -eq 0 ]
  [ "$(cat "$VIGIA_DIR/Caddyfile")" = cloudflare-mode ]
  ! grep -q "host:install-tls" "$STUB_LOG"
  [[ "$output" != *cf-secret-token* ]]
}

@test "setup never prints the generated secrets and shows the backup key once" {
  VIGIA_TLS_MODE=tailscale install_vigia
  for key in VIGIA_MASTER_KEY POSTGRES_PASSWORD VIGIA_GATEKEEPER_SECRET VIGIA_API_DB_PASSWORD VIGIA_BACKUP_DB_PASSWORD; do
    value="$(grep "^$key=" "$VIGIA_DIR/.env" | cut -d= -f2-)"
    [[ "$output" != *"$value"* ]]
  done
  [ "$(grep -c 'AGE-SECRET-KEY-1SECRETPARTFORTESTS9XYZ' <<<"$output")" -eq 1 ]
  ! grep -q 'AGE-SECRET-KEY' "$VIGIA_DIR/.env"
}

@test "setup stops before changing anything when the preflight fails" {
  STUB_MEM_BYTES=1000000000 VIGIA_TLS_MODE=tailscale install_vigia
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALL_LOW_MEMORY* ]]
  [ ! -e "$VIGIA_DIR/.env" ]
  ! grep -q "^host:" "$STUB_LOG"
}

@test "setup refuses when the env file exists" {
  mkdir -p "$VIGIA_DIR"; echo 'A=1' >"$VIGIA_DIR/.env"
  VIGIA_TLS_MODE=tailscale install_vigia
  [[ "$output" == *INSTALL_ALREADY_INSTALLED* ]]
  [ "$(cat "$VIGIA_DIR/.env")" = "A=1" ]
}

@test "setup tells the person how to continue and that the code is single-use" {
  VIGIA_TLS_MODE=tailscale install_vigia
  [[ "$output" == *"24 hours"* ]]
  [[ "$output" == *"vigia setup-code"* ]]
}
