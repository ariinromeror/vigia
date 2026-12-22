# Shared by the update and rollback tests: an installed Vigia (v1) and a v2 bundle to update to.
load helper

# A v1.0.0 .env. VIGIA_JOBOPS_DATA_DIR is no longer generated, but v1.0.0 still requires it,
# so an update must leave the line in place for the way back.
OLD_KEYS=(VIGIA_MASTER_KEY POSTGRES_PASSWORD VIGIA_GATEKEEPER_SECRET VIGIA_API_DB_PASSWORD VIGIA_BACKUP_DB_PASSWORD VIGIA_DOCKER_GID VIGIA_JOBOPS_DATA_DIR)

update_setup() {
  common_setup
  export VIGIA_LIB_DIR="$LIB" VIGIA_BIN_DIR="$TMP/bin" VIGIA_DOCKER_GID=998
  mkdir -p "$VIGIA_BIN_DIR" "$VIGIA_DIR/updates"
  {
    printf 'VIGIA_VERSION=old1111\nVIGIA_RELEASE=v1.0.0-rc.0\nVIGIA_TLS_MODE=cloudflare\nVIGIA_DOMAIN=box.example.org\n'
    for k in "${OLD_KEYS[@]}"; do printf '%s=old-%s\n' "$k" "$k"; done
  } >"$VIGIA_DIR/.env"
  chmod 600 "$VIGIA_DIR/.env"
  echo "compose-v1" >"$VIGIA_DIR/docker-compose.yml"
  echo "caddy-v1" >"$VIGIA_DIR/Caddyfile"
  make_bundle v1.0.0-rc.1 new2222
}

# make_bundle RELEASE IMAGE_TAG: a signed-by-checksum bundle in $TMP/pkg.
make_bundle() {
  PKG="$TMP/pkg"
  rm -rf "$PKG"; mkdir -p "$PKG/src/compose"
  printf '%s\n' "$1" >"$PKG/src/VERSION"
  printf '%s\n' "$2" >"$PKG/src/IMAGE_TAG"
  printf '#!/usr/bin/env bash\n' >"$PKG/src/setup.sh"
  printf '#!/usr/bin/env bash\n# new vigia command\n' >"$PKG/src/vigia"
  cp -r "$LIB" "$PKG/src/lib"
  echo "${BUNDLE_COMPOSE:-compose-v2}" >"$PKG/src/compose/docker-compose.yml"
  echo "caddy-v2" >"$PKG/src/compose/Caddyfile"
  echo "caddy-ts-v2" >"$PKG/src/compose/Caddyfile.tailscale"
  if [[ -z "${BUNDLE_NO_HOST-}" ]]; then
    local script
    for script in facts/install-facts journal/install-journal smart/install-smart install-backup-timer ${BUNDLE_REPAIRS-repairs/install-repairs}; do
      mkdir -p "$PKG/src/host/$(dirname "$script")"
      printf '#!/usr/bin/env bash\necho "host:%s" >>"%s"\n[[ -z "${HOST_FAIL-}" ]] || exit 1\n' "$(basename "$script")" "$STUB_LOG" >"$PKG/src/host/$script.sh"
    done
  fi
  tar -czf "$PKG/vigia-bundle.tar.gz" -C "$PKG/src" .
  (cd "$PKG" && sha256sum vigia-bundle.tar.gz >SHA256SUMS)
}

env_of() { grep -m1 "^$1=" "$VIGIA_DIR/.env" | cut -d= -f2-; }
run_update() { run bash "$INSTALL_DIR/vigia" update --bundle "$PKG/vigia-bundle.tar.gz" "$@"; }
