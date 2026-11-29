#!/usr/bin/env bash
# Server checklist. Run: sudo bash ~/blindaje/checklist.sh [PREFIX]
# Prints PASS/FAIL per point; exit 1 if any FAIL. Log: ~/blindaje/logs/checklist.log
set -uo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$DIR/lib.sh"
require_root
log_to_user checklist

PREFIX="${1:-}"
want() { [[ -z "$PREFIX" || "$1" == "$PREFIX"* ]]; }

# --- group L: lid, screen, name ---
if want L1; then
  cfg="$(systemd-analyze cat-config systemd/logind.conf 2>/dev/null)"
  ok=1
  for k in HandleLidSwitch HandleLidSwitchExternalPower HandleLidSwitchDocked; do
    grep -Eq "^${k}=ignore" <<< "$cfg" || ok=0
  done
  if (( ok )); then pass L1 "lid switch ignored (3 keys)"; else fail L1 "lid switch not set to ignore"; fi
fi
if want L2; then
  v="$(cat /sys/module/kernel/parameters/consoleblank 2>/dev/null)"
  if [[ "$v" == "60" ]]; then pass L2 "screen blanks after 60s"; else fail L2 "consoleblank is '${v:-unset}', want 60"; fi
fi
if want L3; then
  h="$(hostname)"
  if [[ "$h" == "homelab" ]]; then pass L3 "hostname is homelab"; else fail L3 "hostname is '$h', want homelab"; fi
fi

exit "$EXIT_CODE"
