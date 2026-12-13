#!/usr/bin/env bash
# Adds VIGIA_BACKUP_DB_PASSWORD to the .env file when missing, then (always) applies it
# to the database role: ALTER ROLE vigia_backup LOGIN PASSWORD '...'. Re-running fixes drift.
# The password is never printed and never passed as an argument (it goes through stdin).
# Usage: sudo bash gen-backup-db-password.sh /opt/vigia/.env
set -euo pipefail
umask 077

die() { echo "gen-backup-db-password: $1" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "run it as root (sudo bash gen-backup-db-password.sh <.env>)"
(($# == 1)) || die "usage: gen-backup-db-password.sh <path-to-.env>"
env_file="$1"
[[ -f "$env_file" ]] || die "$env_file not found"

if ! grep -q '^VIGIA_BACKUP_DB_PASSWORD=.' "$env_file"; then
  command -v openssl >/dev/null 2>&1 || die "openssl is not installed"
  # Hex only, so it is safe inside a database URL and a SQL literal.
  new_password="$(openssl rand -hex 32)"
  [[ "$new_password" =~ ^[0-9a-f]{64}$ ]] || die "the generated password has an unexpected format"
  tmp="$(mktemp "$env_file.XXXXXX")"
  grep -v '^VIGIA_BACKUP_DB_PASSWORD=' "$env_file" >"$tmp" || true
  printf 'VIGIA_BACKUP_DB_PASSWORD=%s\n' "$new_password" >>"$tmp"
  chmod --reference="$env_file" "$tmp"
  mv "$tmp" "$env_file"
  echo "VIGIA_BACKUP_DB_PASSWORD added to $env_file"
else
  echo "VIGIA_BACKUP_DB_PASSWORD already set"
fi

password="$(grep '^VIGIA_BACKUP_DB_PASSWORD=' "$env_file" | tail -n1 | cut -d= -f2-)"
[[ "$password" =~ ^[0-9a-f]{64}$ ]] || die "VIGIA_BACKUP_DB_PASSWORD in $env_file has an unexpected format"

# printf is a shell builtin, so the password never shows up in a process list.
printf "ALTER ROLE vigia_backup LOGIN PASSWORD '%s';\n" "$password" |
  docker compose --project-directory /opt/vigia -f /opt/vigia/docker-compose.yml \
    --env-file "$env_file" exec -T db psql -U vigia -d vigia -v ON_ERROR_STOP=1 >/dev/null \
  || die "could not enable LOGIN for role vigia_backup (is the db service running and migration 0007 applied?)"
echo "role vigia_backup can log in with the stored password"
