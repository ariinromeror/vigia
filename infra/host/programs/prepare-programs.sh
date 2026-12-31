#!/usr/bin/env bash
# Prepares this server to install programs. Run once, by hand, after disk.sh create and
# firewall-apply.sh. Without it, Vigia installs none of these pieces.
# Usage: sudo bash prepare-programs.sh OWNER_LOGIN OWNER_ID      (the owner's GitHub name and number)
# Test hooks: VIGIA_EUID, VIGIA_CONF_DIR, VIGIA_STATE_DIR, VIGIA_SYSTEMD_DIR, VIGIA_HOST_LIB_DIR.
set -euo pipefail

die() { echo "prepare-programs: $1: $2" >&2; exit 1; }

[[ "${VIGIA_EUID:-$EUID}" -eq 0 ]] || die PREPARE_NOT_ROOT "run it as root (sudo bash prepare-programs.sh ...)"
# The same shapes the installer accepts: a wrong one would leave a configuration it refuses.
[[ $# -eq 2 && "$1" =~ ^[A-Za-z0-9][A-Za-z0-9-]{0,38}$ && "$2" =~ ^[0-9]{1,20}$ ]] \
  || die PREPARE_USAGE "usage: prepare-programs.sh OWNER_LOGIN OWNER_ID"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
conf_dir="${VIGIA_CONF_DIR:-/etc/vigia}"
state_dir="${VIGIA_STATE_DIR:-/var/lib/vigia}"

bash "$here/firewall-check.sh" >/dev/null || die PREPARE_FIREWALL "the firewall of the programs is not in place (firewall-apply.sh)"
systemctl is-enabled --quiet vigia-programs-firewall.service \
  || die PREPARE_FIREWALL "the firewall would not be loaded at boot (firewall-apply.sh --trial, then --confirm)"
bash "$here/disk.sh" check >/dev/null || die PREPARE_DISK "the disk of the programs is not in place (disk.sh create)"

install -d -m 755 "$conf_dir" "$state_dir"
if [[ ! -e "$conf_dir/programs.conf" ]]; then
  printf '# Who may install programs here: the GitHub name and number of the owner.\nOWNER_LOGIN=%s\nOWNER_ID=%s\n' \
    "$1" "$2" >"$conf_dir/programs.conf"
  chmod 644 "$conf_dir/programs.conf"
fi
install -d -m 700 "$conf_dir/installer" "$state_dir/installer"
install -d -m 755 "$state_dir/programs"
bash "$here/install-programs.sh"

echo "prepare-programs: done. No program can be installed until the installer has its own code."
