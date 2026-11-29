#!/usr/bin/env bash
# Step 11: bring the Ethernet port (eno1) up by DHCP so the server leaves by cable.
# Run: sudo bash ~/blindaje/11-cable.sh   Log: ~/blindaje/logs/11-cable.log
# Schedules an automatic rollback in 10 minutes; cancel it (and turn radios off) with 11-confirm.sh.
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$DIR/lib.sh"
require_root
log_to_user 11-cable

IFACE=eno1
CONF=/etc/netplan/60-vigia-cable.yaml

ip link show "$IFACE" >/dev/null 2>&1 || { echo "No $IFACE on this machine." >&2; exit 1; }

# Rollback first, before anything can lock us out.
systemctl stop vigia-rollback-11.timer 2>/dev/null || true
systemd-run --on-active=10min --unit=vigia-rollback-11 /bin/sh -c \
  "rm -f $CONF; netplan apply; rfkill unblock all" >/dev/null
echo "Rollback scheduled in 10 minutes (vigia-rollback-11)."

# Separate file: the installer file (with the wifi) stays untouched.
cat > "$CONF" <<YAML
network:
  version: 2
  ethernets:
    $IFACE:
      dhcp4: true
      dhcp6: false
YAML
chmod 600 "$CONF"
netplan generate
netplan apply

default_dev() { ip route show default | awk '{for(i=1;i<NF;i++) if($i=="dev"){print $(i+1); exit}}'; }
dev=""
for _ in $(seq 1 30); do
  dev="$(default_dev)"
  [[ "$dev" == "$IFACE" ]] && break
  sleep 1
done
ip -br addr show "$IFACE"
ip route show default
if [[ "$dev" == "$IFACE" ]] && ping -c 2 -W 3 1.1.1.1 >/dev/null 2>&1; then
  echo "OK: default route leaves by cable ($IFACE) and internet answers."
  echo "11-cable done. Test within 10 minutes, then run 11-confirm.sh"
else
  echo "FAIL: cable did not become the default route (now '${dev:-none}'). Undoing now."
  rm -f "$CONF"; netplan apply
  systemctl stop vigia-rollback-11.timer || true
  exit 1
fi
