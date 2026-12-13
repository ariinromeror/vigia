# shellcheck shell=bash
# Installs the systemd pieces that live on the host (not in containers).

# install_host_units HOST_SRC TLS_MODE: each installer is the same script Arin's server already uses.
install_host_units() {
  local src="$1" mode="$2" script
  local scripts=(facts/install-facts.sh journal/install-journal.sh smart/install-smart.sh install-backup-timer.sh)
  [[ "$mode" != tailscale ]] || scripts+=(tls/install-tls.sh)
  for script in "${scripts[@]}"; do
    [[ -f "$src/$script" ]] || die INSTALL_HOST_UNIT "$script is missing from the bundle"
    info "Installing $(basename "$script" .sh)"
    bash "$src/$script" >/dev/null || die INSTALL_HOST_UNIT "$(basename "$script") failed; run it by hand to see why: sudo bash $src/$script"
  done
}
