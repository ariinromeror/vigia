#!/usr/bin/env bash
# Installs the Vigia backup service and timer and starts the timer.
# Usage: sudo bash install-backup-timer.sh   (run it from the folder with the unit files)
set -euo pipefail

die() { echo "install-backup-timer: $1" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "run it as root (sudo bash install-backup-timer.sh)"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
for unit in vigia-backup.service vigia-backup.timer; do
  [[ -f "$here/$unit" ]] || die "$here/$unit not found"
  install -m 644 -o root -g root "$here/$unit" "/etc/systemd/system/$unit"
done

systemctl daemon-reload
systemctl enable --now vigia-backup.timer
systemctl list-timers vigia-backup.timer
