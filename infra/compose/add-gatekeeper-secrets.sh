#!/usr/bin/env bash
# Adds VIGIA_GATEKEEPER_SECRET and VIGIA_DOCKER_GID to /opt/vigia/.env when missing.
# Values are generated here and never printed.
# Usage: sudo bash add-gatekeeper-secrets.sh
set -euo pipefail
umask 077

die() { echo "add-gatekeeper-secrets: $1" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "run it as root (sudo bash add-gatekeeper-secrets.sh)"
env_file=/opt/vigia/.env
[[ -f "$env_file" ]] || die "$env_file does not exist; run init-secrets.sh first"

added=()
if ! grep -q '^VIGIA_GATEKEEPER_SECRET=.\+' "$env_file"; then
  sed -i '/^VIGIA_GATEKEEPER_SECRET=/d' "$env_file"
  printf 'VIGIA_GATEKEEPER_SECRET=%s\n' "$(openssl rand -base64 32)" >>"$env_file"
  added+=(VIGIA_GATEKEEPER_SECRET)
fi
if ! grep -q '^VIGIA_DOCKER_GID=.\+' "$env_file"; then
  gid="$(getent group docker | cut -d: -f3)"
  [[ -n "$gid" ]] || die "the docker group does not exist"
  sed -i '/^VIGIA_DOCKER_GID=/d' "$env_file"
  printf 'VIGIA_DOCKER_GID=%s\n' "$gid" >>"$env_file"
  added+=(VIGIA_DOCKER_GID)
fi
chmod 600 "$env_file"
chown root:root "$env_file"
echo "add-gatekeeper-secrets: added: ${added[*]:-nothing (already present)} (values not shown)"
