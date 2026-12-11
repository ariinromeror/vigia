#!/usr/bin/env bash
# Installs the read-only journal relay (socket + per-connection service). Idempotent.
# Usage: sudo bash install-journal.sh
set -euo pipefail

die() { echo "install-journal: $1" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "run it as root (sudo bash install-journal.sh)"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

install -m 644 "$here/vigia-journal.socket" "$here/vigia-journal@.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now vigia-journal.socket
systemctl restart vigia-journal.socket

echo "install-journal: done, socket at /run/vigia/journal.sock"
