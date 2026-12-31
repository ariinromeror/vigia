# shellcheck shell=bash
# shellcheck disable=SC2034  # PREV_VERSION, PREV_RELEASE and MIGRATIONS_BEFORE are read by rollback.sh
# `vigia update [TAG] [--bundle FILE]`: new version with a safety dump and an automatic way back.
# The way back lives in rollback.sh. Test hooks: VIGIA_DIR, VIGIA_EUID, VIGIA_RELEASE_URL.

UPDATE_DB_ARGS=(-U vigia -d vigia)

# count_migrations: how many migrations the database has applied (empty if it cannot tell).
count_migrations() {
  vigia_compose exec -T db psql "${UPDATE_DB_ARGS[@]}" -tAc 'select count(*) from drizzle.__drizzle_migrations' 2>/dev/null \
    | tr -d '[:space:]' || true
}

# dump_database: plain (not encrypted) copy of the database, readable only by root; the last one only.
dump_database() {
  local tmp="${UPDATE_DIR:?}/pre-update.dump.tmp"
  info "Saving a safety copy of the database"
  (umask 077; vigia_compose exec -T db pg_dump "${UPDATE_DB_ARGS[@]}" -Fc >"$tmp") \
    || { rm -f "$tmp"; die UPDATE_DUMP_FAILED "could not copy the database; nothing was changed"; }
  mv "$tmp" "$UPDATE_DUMP"
}

# save_previous: what the way back needs to put the old version in place again.
save_previous() {
  PREV_VERSION="$(env_get "$VIGIA_DIR/.env" VIGIA_VERSION)"
  PREV_RELEASE="$(env_get "$VIGIA_DIR/.env" VIGIA_RELEASE)"
  rm -rf "${UPDATE_DIR:?}/previous"
  install -d -m 700 "$UPDATE_DIR/previous"
  cp "$VIGIA_DIR/docker-compose.yml" "$VIGIA_DIR/Caddyfile" "$UPDATE_DIR/previous/"
  # Which images the way back needs: the host reads it (and only root can) before any space is freed.
  printf '%s\n' "$PREV_VERSION" >"$UPDATE_DIR/previous/version"
}

# pull_release_images: the new compose file decides which images (tags in older releases, digests from
# v1.0.0-rc.2). It may need secrets the release adds, so it reads a scratch copy of .env that has them.
pull_release_images() {
  local scratch status=0
  scratch="$(mktemp)"
  cp "$VIGIA_DIR/.env" "$scratch"
  add_missing_env "$scratch" >/dev/null
  VIGIA_COMPOSE_FILE="$RELEASE_DIR/compose/docker-compose.yml" VIGIA_ENV_FILE="$scratch" VIGIA_VERSION="$IMAGE_TAG" \
    vigia_compose pull --quiet --policy missing || status=$?
  rm -f "$scratch"
  return "$status"
}

apply_release() {
  local mode
  mode="$(env_get "$VIGIA_DIR/.env" VIGIA_TLS_MODE)"
  install_stack_files "$RELEASE_DIR/compose" "${mode:-cloudflare}"
  add_missing_env "$VIGIA_DIR/.env"
  env_put "$VIGIA_DIR/.env" VIGIA_VERSION "$IMAGE_TAG"
  env_put "$VIGIA_DIR/.env" VIGIA_RELEASE "$RELEASE"
}

# install_release_host_units: the host pieces of the new release (sockets for the repairs, timers).
# The new version already runs, so a failure here only warns and says how to finish by hand.
install_release_host_units() {
  local src="$RELEASE_DIR/host" mode
  [[ -d "$src" ]] || { warn "this release has no host pieces; the ones already installed stay as they are"; return 0; }
  mode="$(env_get "$VIGIA_DIR/.env" VIGIA_TLS_MODE)"
  (install_host_units "$src" "${mode:-cloudflare}") \
    || warn "could not install the host pieces of $RELEASE; the new version works. Finish by hand with the command in the INSTALL_HOST_UNIT error above"
}

run_update() {
  local version="" bundle=""
  while (($#)); do
    case "$1" in
      --bundle) bundle="${2:-}"; shift 2 || die UPDATE_USAGE "--bundle needs a file" ;;
      -*) die UPDATE_USAGE "unknown option '$1'. Usage: vigia update [vX.Y.Z] [--bundle FILE]" ;;
      *) version="$1"; shift ;;
    esac
  done
  [[ "${VIGIA_EUID:-$EUID}" -eq 0 ]] || die UPDATE_NOT_ROOT "run the update as root: sudo vigia update"
  fetch_release "$version" "$bundle"
  if [[ "$RELEASE" == "$(env_get "$VIGIA_DIR/.env" VIGIA_RELEASE)" ]]; then
    info "Vigia is already on $RELEASE; nothing to do"
    return 0
  fi
  info "Updating to $RELEASE"
  pull_release_images \
    || die UPDATE_DOWNLOAD_FAILED "could not download the images for $RELEASE; nothing was changed"
  UPDATE_DIR="$VIGIA_DIR/updates"
  UPDATE_DUMP="$UPDATE_DIR/pre-update.dump"
  install -d -m 700 "$UPDATE_DIR"
  dump_database
  MIGRATIONS_BEFORE="$(count_migrations)"
  save_previous
  apply_release
  info "Starting $RELEASE"
  if vigia_compose up -d --wait --wait-timeout 180; then
    rm -f "${UPDATE_DUMP:?}"
    install_vigia_command "$RELEASE_DIR"
    install_release_host_units
    info "Vigia is now on $RELEASE"
  else
    rollback_update
  fi
}
