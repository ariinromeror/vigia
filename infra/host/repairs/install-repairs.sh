#!/usr/bin/env bash
# Installs the two sockets the system repairs use (repeat the backup, which images are in use).
# Idempotent. Usage: sudo bash install-repairs.sh
# Test hooks: VIGIA_EUID, VIGIA_SYSTEMD_DIR, VIGIA_HOST_LIB_DIR.
set -euo pipefail

die() { echo "install-repairs: $1" >&2; exit 1; }

[[ "${VIGIA_EUID:-$EUID}" -eq 0 ]] || die "run it as root (sudo bash install-repairs.sh)"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
systemd_dir="${VIGIA_SYSTEMD_DIR:-/etc/systemd/system}"
lib_dir="${VIGIA_HOST_LIB_DIR:-/usr/local/lib/vigia}"

install -d -m 755 "$lib_dir" "$systemd_dir"
install -m 755 "$here/backup-now.sh" "$here/images-in-use.sh" "$lib_dir/"
install -m 644 "$here/vigia-backup-now.socket" "$here/vigia-backup-now@.service" \
  "$here/vigia-images-in-use.socket" "$here/vigia-images-in-use@.service" "$systemd_dir/"
systemctl daemon-reload
for socket in vigia-backup-now.socket vigia-images-in-use.socket; do
  systemctl enable --now "$socket"
  systemctl restart "$socket"
done

echo "install-repairs: done, sockets at /run/vigia/backup-now.sock and /run/vigia/images-in-use.sock"
