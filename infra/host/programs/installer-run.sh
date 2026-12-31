#!/usr/bin/env bash
# The wrapper behind the installer socket. It measures the server and passes the facts on; the container
# decides. One request on stdin (the socket), one throwaway container, one line back.
# The request is never written to a file nor put in the arguments of a command.
# Test hooks: VIGIA_DIR, VIGIA_HOST_LIB_DIR, VIGIA_STATE_DIR, VIGIA_READ_TIMEOUT, VIGIA_LOCK_WAIT.
set -uo pipefail
export LC_ALL=C

dir="${VIGIA_DIR:-/opt/vigia}"
lib="${VIGIA_HOST_LIB_DIR:-/usr/local/lib/vigia}"
state="${VIGIA_STATE_DIR:-/var/lib/vigia}/installer"
unexpected='{"ok":false,"error":"UNEXPECTED"}'

# From here the caller is only reachable through fd 3; anything else printed goes to the journal.
exec 3>&1 1>&2

# One byte past the limit, so that the installer can tell it is too large. Bash would silently drop a
# NUL, so it becomes another byte that JSON does not accept. The x keeps the trailing newlines.
request="$(timeout "${VIGIA_READ_TIMEOUT:-10}" head -c 16385 | tr '\0' '\001'; printf x)"
request="${request%x}"
exec 0</dev/null

# The enrolment (installer-code.sh) writes the same state of the code: never both at once.
if ! { exec 9<"$state"; } || ! flock -w "${VIGIA_LOCK_WAIT:-60}" 9; then
  echo "<3>INSTALLER_LOCK_BUSY"
  printf '%s\n' "$unexpected" >&3
  exit 1
fi

VIGIA_HOST_FIREWALL=missing VIGIA_HOST_DISK=missing
! bash "$lib/firewall-check.sh" >/dev/null || VIGIA_HOST_FIREWALL=ok
! bash "$lib/disk.sh" check >/dev/null || VIGIA_HOST_DISK=ok
free_bytes="$(df --output=avail -B1 / | tail -n1 | tr -dc '0-9')"
VIGIA_HOST_FREE_GB=$((${free_bytes:-0} / 1073741824))
export VIGIA_HOST_FIREWALL VIGIA_HOST_DISK VIGIA_HOST_FREE_GB

# Only one job runs at a time (MaxConnections=1), so a stopped container of that name is a leftover.
# Without -f it can never stop a running one.
docker rm vigia-installer >/dev/null 2>&1 || true

# printf is a builtin: the request goes down a pipe and is never an argument of a program.
exec {out}< <(exec 3>&-; printf '%s' "$request" | docker compose --project-directory "$dir" \
  -f "$dir/docker-compose.yml" --env-file "$dir/.env" run --rm -T --name vigia-installer installer)
job=$!

line=""
IFS= read -r line <&"$out" || line=""
printf '%s\n' "${line:-$unexpected}" >&3
# The caller has its answer and is let go; this unit stays until the container ends, so that the
# socket takes nobody else meanwhile. Closing is not enough: systemd keeps a copy of the connection
# as long as the unit runs, so the writing side is shut down (bash cannot do that by itself).
python3 -I -c 'import socket; socket.socket(fileno=3).shutdown(socket.SHUT_WR)' 2>/dev/null || true
exec 3>&-
cat <&"$out" >/dev/null
wait "$job" || true
