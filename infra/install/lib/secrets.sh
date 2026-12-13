# shellcheck shell=bash
# Creates and completes /opt/vigia/.env. Values are generated here and never printed:
# only the NAMES of what was added are shown. Test hooks: VIGIA_DIR, VIGIA_STATE_DIR, VIGIA_DOCKER_GID.

ENV_FILE_NAME=.env
GENERATED_KEYS=(VIGIA_MASTER_KEY POSTGRES_PASSWORD VIGIA_GATEKEEPER_SECRET VIGIA_API_DB_PASSWORD VIGIA_BACKUP_DB_PASSWORD VIGIA_DOCKER_GID VIGIA_JOBOPS_DATA_DIR)

env_get() { { grep -m1 "^$2=" "$1" || true; } | cut -d= -f2-; }
env_has() { grep -q "^$2=." "$1"; }

# env_put FILE KEY VALUE: replaces or appends one line, keeping the file private.
env_put() {
  local file="$1" key="$2" value="$3" tmp
  tmp="$(mktemp "$file.XXXXXX")"
  { grep -v "^$key=" "$file" || true; printf '%s=%s\n' "$key" "$value"; } >"$tmp"
  chmod 600 "$tmp"
  mv "$tmp" "$file"
}

generated_value() {
  local gid
  case "$1" in
    VIGIA_MASTER_KEY | VIGIA_GATEKEEPER_SECRET) openssl rand -base64 32 ;;
    POSTGRES_PASSWORD) openssl rand -hex 24 ;;
    VIGIA_API_DB_PASSWORD | VIGIA_BACKUP_DB_PASSWORD) openssl rand -hex 32 ;;
    VIGIA_DOCKER_GID)
      gid="${VIGIA_DOCKER_GID:-$(getent group docker | cut -d: -f3)}"
      [[ -n "$gid" ]] || die INSTALL_NO_DOCKER "the docker group does not exist; install Docker first"
      printf '%s\n' "$gid" ;;
    VIGIA_JOBOPS_DATA_DIR) printf '%s/no-jobops\n' "${VIGIA_STATE_DIR:-/var/lib/vigia}" ;;
  esac
}

# add_missing_env FILE: generates every secret the file does not have yet.
add_missing_env() {
  local file="$1" key value added=()
  for key in "${GENERATED_KEYS[@]}"; do
    env_has "$file" "$key" && continue
    value="$(generated_value "$key")" || return 1
    env_put "$file" "$key" "$value"
    [[ "$key" != VIGIA_JOBOPS_DATA_DIR ]] || mkdir -p "$value"
    added+=("$key")
  done
  info "secrets added: ${added[*]:-nothing (already present)} (values not shown)"
}

# write_env DOMAIN TS_IP TLS_MODE IMAGE_TAG RELEASE: first install only.
# Cloudflare values come from ACME_EMAIL and CF_API_TOKEN in the environment, never from arguments.
write_env() {
  local domain="$1" ts_ip="$2" mode="$3" image_tag="$4" release="$5"
  local dir="${VIGIA_DIR:-/opt/vigia}" file tmp
  file="$dir/$ENV_FILE_NAME"
  [[ ! -e "$file" ]] || die INSTALL_ALREADY_INSTALLED "$file already exists; use 'vigia update' to upgrade"
  install -d -m 755 "$dir"
  tmp="$(mktemp "$dir/.env.XXXXXX")"
  {
    printf 'VIGIA_VERSION=%s\n' "$image_tag"
    printf 'VIGIA_RELEASE=%s\n' "$release"
    printf 'VIGIA_TLS_MODE=%s\n' "$mode"
    printf 'VIGIA_DOMAIN=%s\n' "$domain"
    printf 'VIGIA_TS_IP=%s\n' "$ts_ip"
    printf 'ACME_EMAIL=%s\n' "${ACME_EMAIL:-}"
    printf 'CF_API_TOKEN=%s\n' "${CF_API_TOKEN:-}"
    # Empty on purpose: add-backup-secrets.sh fills it once the database has a server row.
    printf 'VIGIA_SERVER_ID=\n'
  } >"$tmp"
  chmod 600 "$tmp"
  [[ $EUID -ne 0 ]] || chown root:root "$tmp"
  mv "$tmp" "$file"
  add_missing_env "$file"
}
