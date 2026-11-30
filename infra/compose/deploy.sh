#!/usr/bin/env bash
# Deploys a version of the stack and rolls back to the previous one if it fails.
# Usage: sudo bash deploy.sh <short-sha>
set -euo pipefail

die() { echo "deploy: $1" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "run it as root (sudo bash deploy.sh <short-sha>)"
[[ $# -ge 1 ]] || die "usage: sudo bash deploy.sh <short-sha>"
new="$1"
[[ "$new" =~ ^([0-9a-f]{7,40}|main)$ ]] || die "version must be a short commit SHA or main"

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
dir=/opt/vigia
env_file=$dir/.env
[[ -f "$env_file" ]] || die "run init-secrets.sh first"

compose() {
  docker compose --project-directory "$dir" -f "$dir/docker-compose.yml" --env-file "$env_file" "$@"
}

# The version is already validated; the file is never printed.
set_version() {
  sed -i "s/^VIGIA_VERSION=.*/VIGIA_VERSION=$1/" "$env_file"
}

start() {
  compose pull && compose up -d --wait --wait-timeout 180
}

install -m 644 "$here/docker-compose.yml" "$here/Caddyfile" "$dir/"

previous="$(grep -m1 '^VIGIA_VERSION=' "$env_file" | cut -d= -f2- || true)"
printf '%s\n' "$previous" >"$dir/previous_version"

set_version "$new"
echo "deploy: starting $new"
if start; then
  echo "deploy: $new is up"
else
  [[ -n "$previous" ]] || die "$new failed and there is no previous version"
  echo "deploy: $new failed, rolling back to $previous" >&2
  set_version "$previous"
  start || true
  compose ps
  die "$new failed; rolled back to $previous"
fi
compose ps
