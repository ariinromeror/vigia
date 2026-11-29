#!/usr/bin/env bash
# Shared helpers for the hardening scripts. Source it; do not run it.

# shellcheck disable=SC2034  # read by scripts that source this file
EXIT_CODE=0

require_root() {
  if [[ "$(id -u)" -ne 0 ]]; then
    echo "Run with sudo: sudo bash $0" >&2; exit 1
  fi
  if [[ -z "${SUDO_USER:-}" || "$SUDO_USER" == "root" ]]; then
    echo "SUDO_USER is missing: run it with sudo from your normal user." >&2; exit 1
  fi
}

# log_to_user NAME: copy all output to screen and to ~/blindaje/logs/NAME.log (owned by the user)
log_to_user() {
  local dir="/home/$SUDO_USER/blindaje/logs"
  mkdir -p "$dir"
  local file="$dir/$1.log"
  : > "$file"
  chown "$SUDO_USER:$SUDO_USER" "$file"
  exec > >(tee -a "$file") 2>&1
}

# backup_file PATH: copy to PATH.vigia-bak only if that copy does not exist yet
backup_file() {
  [[ -e "$1" && ! -e "$1.vigia-bak" ]] && cp -p "$1" "$1.vigia-bak"
  return 0
}

# load_local_env [VAR...]: load local.env; fail if a requested variable is empty
load_local_env() {
  local f="/home/$SUDO_USER/blindaje/local.env" v
  [[ -r "$f" ]] || { echo "Missing $f" >&2; exit 1; }
  # shellcheck disable=SC1090
  source "$f"
  for v in "$@"; do
    [[ -n "${!v:-}" ]] || { echo "Missing $v in $f" >&2; exit 1; }
  done
}

pass() { echo "PASS $1 $2"; }
fail() { echo "FAIL $1 $2"; EXIT_CODE=1; }
