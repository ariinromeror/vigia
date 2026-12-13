#!/usr/bin/env bash
# Adds the backup settings to /opt/vigia/.env, only the ones that are missing.
# Values arrive on stdin as KEY=VALUE lines (never as arguments). Accepted keys:
#   VIGIA_BACKUP_AGE_RECIPIENT, VIGIA_R2_ENDPOINT, VIGIA_R2_HOST, VIGIA_R2_BUCKET,
#   VIGIA_R2_ACCESS_KEY_ID, VIGIA_R2_SECRET_ACCESS_KEY
# VIGIA_SERVER_ID is read from the database (first row of table servers).
# Only the names of the added keys are printed, never the values.
# Usage: printf '%s\n' ... | sudo bash add-backup-secrets.sh
set -euo pipefail
umask 077

die() { echo "add-backup-secrets: $1" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "run it as root (sudo bash add-backup-secrets.sh)"
env_file=/opt/vigia/.env
[[ -f "$env_file" ]] || die "$env_file does not exist; run init-secrets.sh first"

allowed=" VIGIA_BACKUP_AGE_RECIPIENT VIGIA_R2_ENDPOINT VIGIA_R2_HOST VIGIA_R2_BUCKET VIGIA_R2_ACCESS_KEY_ID VIGIA_R2_SECRET_ACCESS_KEY "
declare -A given=()

while IFS= read -r line || [[ -n "$line" ]]; do
  [[ -n "$line" ]] || continue
  [[ "$line" == *=* ]] || die "a line is not KEY=VALUE"
  key="${line%%=*}"
  value="${line#*=}"
  [[ "$allowed" == *" $key "* ]] || die "key not accepted: ${key:0:40}"
  [[ -n "$value" ]] || die "empty value for $key"
  [[ "$value" != *AGE-SECRET-KEY* ]] || die "$key looks like an age PRIVATE key; it must never be stored on the server"
  [[ "$value" != *[[:space:]]* ]] || die "$key contains whitespace"
  given[$key]="$value"
done

if [[ -n "${given[VIGIA_BACKUP_AGE_RECIPIENT]:-}" ]]; then
  [[ "${given[VIGIA_BACKUP_AGE_RECIPIENT]}" =~ ^age1[a-z0-9]+$ ]] \
    || die "VIGIA_BACKUP_AGE_RECIPIENT must look like age1..."
fi
if [[ -n "${given[VIGIA_R2_ENDPOINT]:-}" ]]; then
  [[ "${given[VIGIA_R2_ENDPOINT]}" =~ ^https://[a-z0-9.-]+\.r2\.cloudflarestorage\.com$ ]] \
    || die "VIGIA_R2_ENDPOINT must be https://<account>.r2.cloudflarestorage.com"
fi

added=()
add_if_missing() {
  local key="$1" value="$2"
  grep -q "^${key}=.\+" "$env_file" && return 0
  sed -i "/^${key}=/d" "$env_file"
  printf '%s=%s\n' "$key" "$value" >>"$env_file"
  added+=("$key")
}

for key in "${!given[@]}"; do
  add_if_missing "$key" "${given[$key]}"
done

if ! grep -q '^VIGIA_SERVER_ID=.\+' "$env_file"; then
  server_id="$(printf '%s\n' "select id from servers order by created_at limit 1" |
    docker compose --project-directory /opt/vigia -f /opt/vigia/docker-compose.yml \
      --env-file "$env_file" exec -T db psql -U vigia -d vigia -tA | tr -d '[:space:]')" \
    || die "could not read the server id from the database"
  [[ "$server_id" =~ ^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$ ]] \
    || die "the server id from the database is not a uuid (is there a row in servers?)"
  add_if_missing VIGIA_SERVER_ID "$server_id"
fi

chmod 600 "$env_file"
chown root:root "$env_file"
echo "add-backup-secrets: added: ${added[*]:-nothing (already present)} (values not shown)"
