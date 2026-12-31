# shellcheck shell=bash
# Installs the systemd pieces that live on the host (not in containers).

# install_host_units HOST_SRC TLS_MODE: each installer is the same script Arin's server already uses.
# The repairs sockets come after the backup timer; a bundle from before they existed simply has no such installer.
install_host_units() {
  local src="$1" mode="$2" script
  local scripts=(facts/install-facts.sh journal/install-journal.sh smart/install-smart.sh install-backup-timer.sh)
  [[ ! -f "$src/repairs/install-repairs.sh" ]] || scripts+=(repairs/install-repairs.sh)
  [[ "$mode" != tailscale ]] || scripts+=(tls/install-tls.sh)
  # Only on a server somebody prepared for installing programs (prepare-programs.sh).
  [[ ! -f "${VIGIA_CONF_DIR:-/etc/vigia}/programs.conf" || ! -f "$src/programs/install-programs.sh" ]] \
    || scripts+=(programs/install-programs.sh)
  for script in "${scripts[@]}"; do
    [[ -f "$src/$script" ]] || die INSTALL_HOST_UNIT "$script is missing from the bundle"
    info "Installing $(basename "$script" .sh)"
    bash "$src/$script" >/dev/null || die INSTALL_HOST_UNIT "$(basename "$script") failed; run it by hand to see why: sudo bash $src/$script"
  done
}
