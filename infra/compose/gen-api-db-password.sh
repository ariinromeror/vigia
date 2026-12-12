#!/usr/bin/env bash
# Adds VIGIA_API_DB_PASSWORD to the .env file once. The password is never printed.
# Usage: bash gen-api-db-password.sh /opt/vigia/.env
set -euo pipefail
umask 077

die() { echo "gen-api-db-password: $1" >&2; exit 1; }

(($# == 1)) || die "usage: gen-api-db-password.sh <path-to-.env>"
env_file="$1"
[[ -f "$env_file" ]] || die "$env_file not found"

if grep -q '^VIGIA_API_DB_PASSWORD=.' "$env_file"; then
  echo "already set"
  exit 0
fi

command -v openssl >/dev/null 2>&1 || die "openssl is not installed"
# Hex only, so it is safe inside a database URL.
password="$(openssl rand -hex 32)"
[[ "$password" =~ ^[0-9a-f]{64}$ ]] || die "the generated password has an unexpected format"

tmp="$(mktemp "$env_file.XXXXXX")"
grep -v '^VIGIA_API_DB_PASSWORD=' "$env_file" >"$tmp" || true
printf 'VIGIA_API_DB_PASSWORD=%s\n' "$password" >>"$tmp"
chmod --reference="$env_file" "$tmp"
mv "$tmp" "$env_file"
echo "VIGIA_API_DB_PASSWORD added to $env_file"
