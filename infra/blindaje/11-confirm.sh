#!/usr/bin/env bash
# Step 11: cancel the rollback and turn wifi and Bluetooth off, only if the route is by cable.
# Run: sudo bash ~/blindaje/11-confirm.sh   Log: ~/blindaje/logs/11-confirm.log
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$DIR/lib.sh"
require_root
log_to_user 11-confirm
dev="$(ip route show default | awk '{for(i=1;i<NF;i++) if($i=="dev"){print $(i+1); exit}}')"
if [[ ! "$dev" =~ ^(en|eth) ]]; then
  echo "Default route leaves by '${dev:-none}', not by cable: nothing changed." >&2; exit 1
fi
systemctl stop vigia-rollback-11.timer
rfkill block wifi
rfkill block bluetooth
echo "rollback cancelled; wifi and Bluetooth blocked (route by $dev)"
rfkill list
