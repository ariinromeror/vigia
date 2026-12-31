#!/usr/bin/env bash
# Installs the server pieces that installing programs needs: the nightly Docker update, the installer
# socket and its enrolment script, and disk.sh and the programs firewall (copied, never run from here).
# Idempotent. Usage: sudo bash install-programs.sh
# Test hooks: VIGIA_EUID, VIGIA_SYSTEMD_DIR, VIGIA_HOST_LIB_DIR.
set -euo pipefail

die() { echo "install-programs: $1" >&2; exit 1; }

[[ "${VIGIA_EUID:-$EUID}" -eq 0 ]] || die "run it as root (sudo bash install-programs.sh)"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
systemd_dir="${VIGIA_SYSTEMD_DIR:-/etc/systemd/system}"
lib_dir="${VIGIA_HOST_LIB_DIR:-/usr/local/lib/vigia}"

install -d -m 755 "$lib_dir" "$systemd_dir"
install -m 755 "$here/docker-update.sh" "$here/disk.sh" "$here/firewall-apply.sh" "$here/firewall-check.sh" \
  "$here/installer-run.sh" "$here/installer-ask.py" "$here/installer-code.sh" "$lib_dir/"
# The rules in place are the confirmed ones: an update never changes them, they are tried by hand.
if [[ ! -e "$lib_dir/programs.nft" ]]; then
  install -m 644 "$here/programs.nft" "$lib_dir/"
elif ! cmp -s "$here/programs.nft" "$lib_dir/programs.nft"; then
  echo "install-programs: FIREWALL_RULES_PENDING this release brings other firewall rules; the ones in use stay." \
    "Try them with: sudo bash $here/firewall-apply.sh --trial, then the same with --confirm" >&2
fi
install -m 644 "$here/vigia-docker-update.service" "$here/vigia-docker-update.timer" \
  "$here/vigia-programs-firewall.service" "$here/vigia-installer.socket" "$here/vigia-installer@.service" "$systemd_dir/"
systemctl daemon-reload
systemctl enable --now vigia-docker-update.timer
systemctl enable --now vigia-installer.socket
systemctl restart vigia-installer.socket

echo "install-programs: done, installer socket at /run/vigia/installer.sock, Docker updated every night at 04:40"
