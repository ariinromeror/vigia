#!/usr/bin/env bash
# Enrols the installer's own 6-digit code, by hand and as root: tools/installer-code on the owner's
# computer calls it over ssh. It runs the other entry of the installer image, which the socket cannot reach.
# Usage: sudo bash installer-code.sh new|confirm|discard|status
# `new` writes the QR image to the output; `confirm` reads the 6 digits from the input.
# Test hooks: VIGIA_EUID, VIGIA_DIR, VIGIA_CONF_DIR, VIGIA_STATE_DIR, VIGIA_LOCK_WAIT.
set -euo pipefail

die() { echo "installer-code: $1: $2" >&2; exit 1; }

[[ "${VIGIA_EUID:-$EUID}" -eq 0 ]] || die INSTALLER_CODE_NOT_ROOT "run it as root (sudo bash installer-code.sh ...)"
[[ $# -eq 1 && "$1" =~ ^(new|confirm|discard|status)$ ]] \
  || die INSTALLER_CODE_USAGE "usage: installer-code.sh new|confirm|discard|status"

dir="${VIGIA_DIR:-/opt/vigia}"
key_dir="${VIGIA_CONF_DIR:-/etc/vigia}/installer"
state_dir="${VIGIA_STATE_DIR:-/var/lib/vigia}/installer"
# Docker would create a missing folder by itself, open to everybody.
[[ -d "$key_dir" && -d "$state_dir" ]] || die INSTALLER_CODE_NOT_PREPARED "run prepare-programs.sh first"
# A job of the socket (installer-run.sh) writes the same state. The container keeps the lock until it ends.
exec 9<"$state_dir"
flock -w "${VIGIA_LOCK_WAIT:-120}" 9 || die INSTALLER_CODE_BUSY "a job of the installer is still running; try again"

image="$(docker compose --project-directory "$dir" -f "$dir/docker-compose.yml" --env-file "$dir/.env" \
  --profile installer config --images installer)"
[[ -n "$image" ]] || die INSTALLER_CODE_NO_IMAGE "the installer image is not in $dir/docker-compose.yml"

# No log driver: the output of `new` is the key, and Docker would keep a copy of it.
exec docker run --rm -i --log-driver none --network none --read-only --cap-drop ALL \
  --security-opt no-new-privileges -v "$key_dir:/etc/vigia/installer" -v "$state_dir:/state" \
  --entrypoint node "$image" apps/installer/src/enroll/enroll-main.ts "$1"
