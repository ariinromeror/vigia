#!/usr/bin/env bash
# Step 3: Lynis "before" score, system update, hostname, lid ignored, screen blank.
# Run: sudo bash ~/blindaje/03-baseline.sh   (safe to repeat)
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$DIR/lib.sh"
require_root
log_to_user 03-baseline
export DEBIAN_FRONTEND=noninteractive

echo "== 1. Lynis audit (before) =="
apt-get update -y
apt-get install -y lynis
lynis audit system --quick --no-colors || true
echo "--- Lynis summary ---"
grep -E '^hardening_index=' /var/log/lynis-report.dat || echo "hardening_index not found"
grep -E '^(warning|suggestion)\[\]=' /var/log/lynis-report.dat || true

echo "== 2. Full upgrade =="
apt-get full-upgrade -y

echo "== 3. Hostname =="
hostnamectl set-hostname homelab
backup_file /etc/hosts
if grep -qE '^127\.0\.1\.1\s' /etc/hosts; then
  sed -i -E 's/^127\.0\.1\.1\s.*/127.0.1.1 homelab/' /etc/hosts
else
  echo "127.0.1.1 homelab" >> /etc/hosts
fi

echo "== 4. Lid closed = keep running =="
mkdir -p /etc/systemd/logind.conf.d
cat > /etc/systemd/logind.conf.d/10-vigia-lid.conf <<'CONF'
[Login]
HandleLidSwitch=ignore
HandleLidSwitchExternalPower=ignore
HandleLidSwitchDocked=ignore
CONF
systemctl restart systemd-logind

echo "== 5. Screen blank after 60 s =="
backup_file /etc/default/grub
if ! grep -E '^GRUB_CMDLINE_LINUX_DEFAULT=.*consoleblank=' /etc/default/grub >/dev/null; then
  sed -i -E 's/^(GRUB_CMDLINE_LINUX_DEFAULT=")(.*)"/\1\2 consoleblank=60"/' /etc/default/grub
fi
grep -E '^GRUB_CMDLINE_LINUX_DEFAULT=' /etc/default/grub
update-grub

echo "== Done. Reboot to apply: sudo reboot =="
