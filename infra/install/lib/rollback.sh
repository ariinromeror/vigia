# shellcheck shell=bash
# The way back of `vigia update`: old files and version again, and the database dump if the
# new version had already changed the database. Needs the variables run_update set.

rollback_failed() {
  printf 'UPDATE_ROLLBACK_FAILED: %s.\nYour database copy from before the update is at %s (keep it).\n' "$1" "$UPDATE_DUMP" >&2
  exit 4
}

restore_previous_files() {
  install -m 644 "$UPDATE_DIR/previous/docker-compose.yml" "$UPDATE_DIR/previous/Caddyfile" "$VIGIA_DIR/"
  env_put "$VIGIA_DIR/.env" VIGIA_VERSION "$PREV_VERSION"
  env_put "$VIGIA_DIR/.env" VIGIA_RELEASE "$PREV_RELEASE"
}

# restore_dump: only the database goes back; the stack is stopped first so nothing writes during it.
restore_dump() {
  warn "The new version changed the database; putting the old data back"
  vigia_compose stop >/dev/null || rollback_failed "could not stop the stack"
  vigia_compose up -d --wait db >/dev/null || rollback_failed "the database did not start"
  vigia_compose exec -T db pg_restore --clean --if-exists --single-transaction "${UPDATE_DB_ARGS[@]}" <"$UPDATE_DUMP" \
    || rollback_failed "could not restore the database"
}

rollback_update() {
  warn "$RELEASE did not start; going back to ${PREV_RELEASE:-the previous version}"
  restore_previous_files
  if [[ "$(count_migrations)" != "$MIGRATIONS_BEFORE" ]]; then restore_dump; fi
  vigia_compose up -d --wait --wait-timeout 180 || rollback_failed "the previous version did not start either"
  printf 'UPDATE_ROLLED_BACK: %s failed to start; Vigia is back on %s and works as before.\n' "$RELEASE" "${PREV_RELEASE:-the previous version}" >&2
  exit 3
}
