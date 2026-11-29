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

# --- group S: SSH hardening (reads the effective config with sshd -T) ---
if [[ -z "$PREFIX" || "$PREFIX" == S* ]]; then
  load_local_env ADMIN_USER TS_IP
  sshd_cfg="$(sshd -T 2>/dev/null)"
  sv() { awk -v k="$1" '$1==k {print $2; exit}' <<< "$sshd_cfg"; }
  if want S1; then
    if [[ "$(sv passwordauthentication)" == "no" ]]; then pass S1 "password login off"; else fail S1 "passwordauthentication is not no"; fi
  fi
  if want S2; then
    if [[ "$(sv kbdinteractiveauthentication)" == "no" ]]; then pass S2 "keyboard-interactive login off"; else fail S2 "kbdinteractiveauthentication is not no"; fi
  fi
  if want S3; then
    if [[ "$(sv permitrootlogin)" == "no" ]]; then pass S3 "root login off"; else fail S3 "permitrootlogin is not no"; fi
  fi
  if want S4; then
    if [[ "$(sv allowusers)" == "$ADMIN_USER" && "$(grep -c '^allowusers ' <<< "$sshd_cfg")" == "1" ]]; then pass S4 "only the admin user may log in"
    else fail S4 "allowusers is not exactly the admin user"; fi
  fi
  if want S5; then
    if [[ "$(sv pubkeyauthentication)" == "yes" ]]; then pass S5 "key login on"; else fail S5 "pubkeyauthentication is not yes"; fi
  fi
  if want S6; then
    if [[ "$(sv x11forwarding)" == "no" && "$(sv allowagentforwarding)" == "no" && "$(sv allowtcpforwarding)" == "no" \
      && "$(sv maxauthtries)" == "3" && "$(sv logingracetime)" == "30" ]]; then pass S6 "forwarding off, 3 tries, 30 s grace"
    else fail S6 "forwarding, maxauthtries or logingracetime not as expected"; fi
  fi
  if want S7; then
    listen="$(ss -tlnH 2>/dev/null | awk '{print $4}' | grep -E ':22$' | sort -u)"
    # shellcheck disable=SC2153  # TS_IP comes from local.env
    if [[ "$listen" == "$TS_IP:22" ]]; then pass S7 "port 22 listens only on the Tailscale address"
    else fail S7 "port 22 listens on: ${listen:-nothing}"; fi
  fi
  if want S8; then
    if grep -rEqs '^[^#]*NOPASSWD' /etc/sudoers /etc/sudoers.d/; then fail S8 "NOPASSWD found in sudoers"
    else pass S8 "no NOPASSWD in sudoers"; fi
  fi
fi

exit "$EXIT_CODE"
