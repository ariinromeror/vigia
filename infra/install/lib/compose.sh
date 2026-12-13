# shellcheck shell=bash
# One place that knows how to call docker compose for the installed stack.

: "${VIGIA_DIR:=/opt/vigia}"

vigia_compose() {
  docker compose --project-directory "$VIGIA_DIR" -f "$VIGIA_DIR/docker-compose.yml" --env-file "$VIGIA_DIR/.env" "$@"
}
