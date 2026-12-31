# shellcheck shell=bash
# `vigia uninstall [--purge]`: removes Vigia but keeps your data; --purge removes the data too.
# Never touches Docker or Tailscale.
# Test hooks: VIGIA_DIR, VIGIA_EUID, VIGIA_BIN_DIR, VIGIA_SBIN_DIR, VIGIA_SYSTEMD_DIR, VIGIA_HOST_LIB_DIR, VIGIA_BACKUP_DIR, VIGIA_STATE_DIR, VIGIA_CONF_DIR.

UNINSTALL_UNITS=(vigia-backup.timer vigia-backup.service vigia-host-facts.timer vigia-host-facts.service
  vigia-journal.socket vigia-journal@.service vigia-smart.timer vigia-smart.service vigia-tls-cert.timer vigia-tls-cert.service
  vigia-backup-now.socket vigia-backup-now@.service vigia-images-in-use.socket vigia-images-in-use@.service
  vigia-docker-update.timer vigia-docker-update.service
  vigia-programs-firewall.service vigia-installer.socket vigia-installer@.service)
UNINSTALL_SBIN=(vigia-host-facts vigia-smart-run vigia-tls-cert-run)
UNINSTALL_LIB=(backup-now.sh images-in-use.sh docker-update.sh disk.sh firewall-apply.sh firewall-check.sh programs.nft
  installer-run.sh installer-ask.py installer-code.sh)

# deep_enough PATH: at least two folders deep, so a mistake can never point at / or /usr.
deep_enough() { [[ "$1" =~ ^/[^/]+/[^/]+ ]]; }

confirm_purge() {
  local dir phrase=""
  for dir in "$VIGIA_DIR" "$BACKUP_DIR" "$STATE_DIR" "$CONF_DIR"; do
    deep_enough "$dir" || die UNINSTALL_UNSAFE_PATH "refusing to delete '$dir'"
  done
  info "This deletes EVERYTHING of Vigia: the database, the secrets and the backups in $BACKUP_DIR."
  info "It cannot be undone. Type exactly: delete everything"
  read -r phrase || true
  [[ "$phrase" == "delete everything" ]] || die UNINSTALL_NOT_CONFIRMED "the phrase did not match; nothing was changed"
}

remove_host_units() {
  local unit systemd="${VIGIA_SYSTEMD_DIR:-/etc/systemd/system}" sbin="${VIGIA_SBIN_DIR:-/usr/local/sbin}"
  for unit in "${UNINSTALL_UNITS[@]}"; do
    [[ -f "$systemd/$unit" ]] || continue
    case "$unit" in
      *.timer | *.socket) systemctl disable --now "$unit" >/dev/null 2>&1 || true ;;
      vigia-programs-firewall.service)
        systemctl disable "$unit" >/dev/null 2>&1 || true
        info "The firewall tables of the programs stay until the next restart (now: sudo nft 'delete table inet vigia_programs; delete table bridge vigia_programs')" ;;
    esac
    rm -f "${systemd:?}/${unit:?}"
  done
  for unit in "${UNINSTALL_SBIN[@]}"; do rm -f "${sbin:?}/${unit:?}"; done
  for unit in "${UNINSTALL_LIB[@]}"; do rm -f "${VIGIA_HOST_LIB_DIR:-/usr/local/lib/vigia}/${unit:?}"; done
  systemctl daemon-reload || true
}

run_uninstall() {
  local purge="" volumes=()
  case "${1:-}" in
    "") ;;
    --purge) purge=1 ;;
    *) printf 'Usage: vigia uninstall [--purge]\n' >&2; exit 2 ;;
  esac
  [[ "${VIGIA_EUID:-$EUID}" -eq 0 ]] || die UNINSTALL_NOT_ROOT "run it as root: sudo vigia uninstall"
  BACKUP_DIR="${VIGIA_BACKUP_DIR:-/var/backups/vigia}"
  STATE_DIR="${VIGIA_STATE_DIR:-/var/lib/vigia}"
  CONF_DIR="${VIGIA_CONF_DIR:-/etc/vigia}"
  local prepared=""   # this server was prepared for installing programs
  [[ ! -d "$CONF_DIR" ]] || prepared=1
  [[ -z "$purge" ]] || { confirm_purge; volumes=(--volumes); }
  info "Stopping and removing Vigia's containers"
  # With the installer's profile, or its network would be left behind.
  vigia_compose --profile installer down --remove-orphans "${volumes[@]}" || die UNINSTALL_STOP_FAILED "could not stop the stack; nothing else was removed"
  remove_host_units
  if [[ -n "$purge" ]]; then
    rm -rf "${VIGIA_DIR:?}" "${BACKUP_DIR:?}" "${STATE_DIR:?}" "${CONF_DIR:?}"
    info "Vigia and all its data are gone. Docker and Tailscale were not touched."
    [[ -z "$prepared" ]] || info "Kept: the disk of the programs (/var/lib/vigia-programs); it is never deleted here."
  else
    rm -rf "${VIGIA_DIR:?}"/{lib,releases,updates,certs,docker-compose.yml,Caddyfile}
    info "Vigia is removed. Docker and Tailscale were not touched. Kept:"
    info "  - the database and other Docker volumes (see: docker volume ls)"
    info "  - your secrets: $VIGIA_DIR/.env"
    info "  - your backups: $BACKUP_DIR"
    [[ -z "$prepared" ]] || info "  - the installer's settings and key in $CONF_DIR, and the disk of the programs"
    info "To delete these too, remove them by hand (next time use: vigia uninstall --purge)."
  fi
  rm -f "${VIGIA_BIN_DIR:-/usr/local/bin}/vigia"
}
