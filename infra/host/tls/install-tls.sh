#!/usr/bin/env bash
# Installs the certificate script and its weekly timer, and issues the first certificate.
# Only used in Tailscale mode. Safe to run again.
# Usage: sudo bash install-tls.sh
set -euo pipefail

die() { echo "install-tls: $1" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "run it as root (sudo bash install-tls.sh)"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

install -m 755 "$here/vigia-tls-cert-run" /usr/local/sbin/vigia-tls-cert-run
install -m 644 "$here/vigia-tls-cert.service" "$here/vigia-tls-cert.timer" /etc/systemd/system/

systemctl daemon-reload
systemctl enable --now vigia-tls-cert.timer
systemctl start vigia-tls-cert.service || die "first certificate failed: journalctl -u vigia-tls-cert.service"

echo "install-tls: done, certificate in /opt/vigia/certs"
