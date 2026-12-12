#!/usr/bin/env bash
# Writes host facts (pending updates, reboot flag, tailscale peers) to /run/vigia/host-facts.json (atomic).
# VIGIA_FACTS_OUT and VIGIA_REBOOT_FLAG exist so a test can run it as a normal user.
set -euo pipefail

out="${VIGIA_FACTS_OUT:-/run/vigia/host-facts.json}"
reboot_flag="${VIGIA_REBOOT_FLAG:-/var/run/reboot-required}"

die() { echo "vigia-host-facts: $1" >&2; exit 1; }

# Prints the peers as JSON [{"id","name"}]; any failure gives [].
peers_json() {
  local raw
  raw="$(tailscale status --json 2>/dev/null)" || { echo '[]'; return; }
  if command -v jq >/dev/null 2>&1; then
    jq -c '[(.Peer // {}) | to_entries[] | {id: (.value.PublicKey // .value.ID // .key), name: (.value.HostName // "")}]' \
      <<<"$raw" 2>/dev/null || echo '[]'
  else
    python3 -c '
import json, sys
try:
    peers = json.load(sys.stdin).get("Peer") or {}
    print(json.dumps([{"id": p.get("PublicKey") or p.get("ID") or k, "name": p.get("HostName") or ""} for k, p in peers.items()], separators=(",", ":")))
except Exception:
    print("[]")
' <<<"$raw" || echo '[]'
  fi
}

command -v apt-get >/dev/null 2>&1 || die "apt-get not found"
installs="$(LC_ALL=C apt-get -s upgrade 2>/dev/null | grep '^Inst' || true)"
updates=0
security=0
if [[ -n "$installs" ]]; then
  updates="$(grep -c '' <<<"$installs")"
  security="$(grep -c -e '-security' <<<"$installs" || true)"
fi

reboot=false
[[ -e "$reboot_flag" ]] && reboot=true

at="$(date -u +%Y-%m-%dT%H:%M:%S.000Z)"
mkdir -p "$(dirname "$out")"
tmp="$out.tmp"
printf '{"at":"%s","rebootRequired":%s,"updates":%s,"securityUpdates":%s,"tailscalePeers":%s}\n' \
  "$at" "$reboot" "$updates" "$security" "$(peers_json)" >"$tmp"
# Only root can hand the file to the docker group; a test run as a normal user skips it.
if [[ $EUID -eq 0 ]]; then chown root:docker "$tmp"; fi
chmod 0640 "$tmp"
mv "$tmp" "$out"
