# shellcheck shell=bash
# One place that knows how to call docker compose for the installed stack.

: "${VIGIA_DIR:=/opt/vigia}"

# VIGIA_COMPOSE_FILE and VIGIA_ENV_FILE: another compose or env file (an update downloads the images the NEW file names).
vigia_compose() {
  docker compose --project-directory "$VIGIA_DIR" -f "${VIGIA_COMPOSE_FILE:-$VIGIA_DIR/docker-compose.yml}" --env-file "${VIGIA_ENV_FILE:-$VIGIA_DIR/.env}" "$@"
}
