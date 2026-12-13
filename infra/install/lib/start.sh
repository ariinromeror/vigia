# shellcheck shell=bash
# Puts the stack files in place, starts it and asks the API for the setup code.
# Test hooks: VIGIA_BIN_DIR.

install_stack_files() {
  local src="$1" mode="$2" caddyfile=Caddyfile
  [[ "$mode" != tailscale ]] || caddyfile=Caddyfile.tailscale
  install -d -m 755 "$VIGIA_DIR" "$VIGIA_DIR/certs"
  install -m 644 "$src/docker-compose.yml" "$VIGIA_DIR/docker-compose.yml"
  install -m 644 "$src/$caddyfile" "$VIGIA_DIR/Caddyfile"
}

# install_vigia_command RELEASE_DIR: the `vigia` order and the libraries it needs.
install_vigia_command() {
  local release_dir="$1" bin_dir="${VIGIA_BIN_DIR:-/usr/local/bin}"
  rm -rf "${VIGIA_DIR:?}/lib"
  cp -r "$release_dir/lib" "$VIGIA_DIR/lib"
  install -d "$bin_dir"
  install -m 755 "$release_dir/vigia" "$bin_dir/vigia"
}

# start_stack COMPOSE_SRC IMAGE_TAG: pull, push keys, start and wait until healthy.
start_stack() {
  local src="$1" tag="$2"
  info "Downloading images (this can take a few minutes)"
  vigia_compose pull --quiet || die INSTALL_START_FAILED "could not download the images for $tag from ghcr.io"
  bash "$src/gen-vapid.sh" "$VIGIA_DIR/.env" "ghcr.io/ariinromeror/vigia-worker:$tag" >/dev/null \
    || die INSTALL_START_FAILED "could not create the phone-alert keys"
  info "Starting Vigia"
  vigia_compose up -d --wait --wait-timeout 180 \
    || die INSTALL_START_FAILED "the stack did not become healthy; see: docker compose --project-directory $VIGIA_DIR logs"
}

# issue_setup_code: sets SETUP_CODE and SETUP_EXPIRES from the API's own command.
issue_setup_code() {
  local out
  out="$(vigia_compose exec -T api node apps/api/src/cli/setup-code.ts)" \
    || die INSTALL_SETUP_CODE "could not create the setup code; try again later with: vigia setup-code"
  SETUP_CODE="$(sed -n 1p <<<"$out")"
  SETUP_EXPIRES="$(sed -n 2p <<<"$out")"
}

# backup_roles COMPOSE_SRC: the backup database role and the server id (needs the stack running).
backup_roles() {
  local src="$1"
  bash "$src/gen-backup-db-password.sh" "$VIGIA_DIR/.env" >/dev/null \
    || die INSTALL_START_FAILED "could not enable the backup database role"
  bash "$src/add-backup-secrets.sh" </dev/null >/dev/null \
    || die INSTALL_START_FAILED "could not store the server id for the backups"
}

print_summary() {
  info ""
  info "Vigia is running."
  info ""
  info "  Open:  https://$TLS_DOMAIN   (from a device signed in to your Tailscale network)"
  info "  Code:  $SETUP_CODE"
  info ""
  info "The code works once and stops working in 24 hours ($SETUP_EXPIRES). Do not share it."
  info "If it expires, make a new one with: vigia setup-code"
}
