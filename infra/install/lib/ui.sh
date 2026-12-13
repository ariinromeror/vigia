# shellcheck shell=bash
# Messages for the installer. Never call die inside $(...): it would only end the subshell.

info() { printf '%s\n' "$*"; }
warn() { printf 'warning: %s\n' "$*" >&2; }

# die CODE message: prints "CODE: message" on stderr and stops with status 1.
die() {
  local code="$1"
  shift
  printf '%s: %s\n' "$code" "$*" >&2
  exit 1
}
