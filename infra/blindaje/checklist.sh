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

# --- group T: Tailscale ---
ts_ip="$(tailscale ip -4 2>/dev/null | head -n1)"
if want T1; then
  if command -v tailscale >/dev/null && tailscale status >/dev/null 2>&1; then pass T1 "tailscale connected"
  else fail T1 "tailscale not installed or not connected"; fi
fi
if want T2; then
  if [[ "$ts_ip" =~ ^100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.[0-9]+\.[0-9]+$ ]]; then pass T2 "own address is inside 100.64.0.0/10"
  else fail T2 "no Tailscale address in 100.64.0.0/10"; fi
fi
if want T3; then
  if command -v tailscale >/dev/null \
    && tailscale serve status 2>&1 | grep -qi "no serve config" \
    && tailscale funnel status 2>&1 | grep -qi "no serve config"; then pass T3 "nothing published with serve or funnel"
  else fail T3 "serve or funnel has something published (or tailscale missing)"; fi
fi
if want T4; then
  if command -v tailscale >/dev/null && tailscale debug prefs 2>/dev/null | grep -Eq '"RunSSH": *false'; then pass T4 "Tailscale SSH is off"
  else fail T4 "Tailscale SSH is on (or tailscale missing)"; fi
fi

if want T7; then
  if command -v tailscale >/dev/null && out=$(tailscale lock status 2>&1) \
    && grep -q "Tailnet Lock is ENABLED" <<<"$out" && grep -q "(self)" <<<"$out"; then pass T7 "Tailnet Lock enabled and this node is a trusted signer"
  else fail T7 "Tailnet Lock not enabled (or this node is not trusted)"; fi
fi

exit "$EXIT_CODE"
