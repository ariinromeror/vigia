#!/usr/bin/env bash
# Restore test: starts a throwaway in-memory Postgres (restore-db), then runs the backup
# image's `restore-test` command, which reads the age PRIVATE key from stdin, restores the
# newest backup into it and records the result. restore-db is always removed at the end.
# The key is only piped through, never written to disk or printed.
#
# Usage from the Mint (sudo -S consumes exactly the first line, the rest reaches this script):
#   (cat ~/privado/home_lab/sudo.txt; cat ~/privado/home_lab/backup/<keyfile>) | \
#     ssh arin@100.76.24.46 'sudo -S -p "" bash /home/arin/vigia-compose/restore-test.sh'
set -euo pipefail
umask 077

die() { echo "restore-test: $1" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "run it as root (sudo bash restore-test.sh)"
[[ ! -t 0 ]] || die "stdin is a terminal; pipe the age private key file into this script"

compose=(docker compose --project-directory /opt/vigia -f /opt/vigia/docker-compose.yml --env-file /opt/vigia/.env)
# shellcheck disable=SC2329  # called by the EXIT trap below

cleanup() {
  "${compose[@]}" --profile restore rm -sf restore-db >/dev/null 2>&1 || true
}
trap cleanup EXIT
trap 'exit 130' INT TERM

"${compose[@]}" --profile restore up -d --wait restore-db >/dev/null \
  || die "restore-db did not become healthy"

# stdin of this script (the key) is inherited by the container; -T avoids a TTY.
status=0
"${compose[@]}" --profile backup run --rm -T backup restore-test || status=$?
exit "$status"
