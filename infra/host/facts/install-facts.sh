#!/usr/bin/env bash
# Installs the host-facts script and its 6-hourly timer. Safe to run again.
# Usage: sudo bash install-facts.sh
set -euo pipefail

die() { echo "install-facts: $1" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "run it as root (sudo bash install-facts.sh)"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

install -m 755 "$here/host-facts.sh" /usr/local/sbin/vigia-host-facts
install -m 644 "$here/vigia-host-facts.service" "$here/vigia-host-facts.timer" /etc/systemd/system/

systemctl daemon-reload
systemctl enable --now vigia-host-facts.timer
systemctl start vigia-host-facts.service || die "first run failed: journalctl -u vigia-host-facts.service"

echo "install-facts: done, /run/vigia/host-facts.json written"
