#!/usr/bin/env bash
# Installs smartmontools and the hourly disk-health timer.
# Usage: sudo bash install-smart.sh
set -euo pipefail

die() { echo "install-smart: $1" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "run it as root (sudo bash install-smart.sh)"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

command -v smartctl >/dev/null 2>&1 || apt-get install -y smartmontools

install -d -m 755 -o root -g root /var/lib/vigia
install -m 755 "$here/vigia-smart-run" /usr/local/sbin/vigia-smart-run
install -m 644 "$here/vigia-smart.service" "$here/vigia-smart.timer" /etc/systemd/system/

systemctl daemon-reload
systemctl enable --now vigia-smart.timer
systemctl start vigia-smart.service || die "first run failed: journalctl -u vigia-smart.service"

echo "install-smart: done, /var/lib/vigia/smart.json written"
