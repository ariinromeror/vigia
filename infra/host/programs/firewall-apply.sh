#!/usr/bin/env bash
# Loads the firewall tables of the programs (programs.nft).
# Usage: firewall-apply.sh [--trial | --confirm]
#   (nothing)  load it and check it
#   --trial    first schedule the way back in 10 minutes (the confirmed rules, or none), then load it
#   --confirm  check it, keep it as what boot loads, enable that service and cancel the way back
# Test hooks: VIGIA_EUID, VIGIA_NFT_FILE, VIGIA_HOST_LIB_DIR, VIGIA_SYSTEMD_DIR, VIGIA_RUN_DIR,
# VIGIA_TRIAL_MIN (also for the test machine).
set -euo pipefail
export LC_ALL=C

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
rules="${VIGIA_NFT_FILE:-$here/programs.nft}"
range=10.201.0.0/16
rollback=vigia-programs-firewall-rollback
service=vigia-programs-firewall.service
lib_dir="${VIGIA_HOST_LIB_DIR:-/usr/local/lib/vigia}"
systemd_dir="${VIGIA_SYSTEMD_DIR:-/etc/systemd/system}"
previous="${VIGIA_RUN_DIR:-/run}/vigia-programs-firewall.previous.nft"

die() { echo "firewall: $1: $2" >&2; exit 1; }

# Routes inside the range, or wider ones that cover it. Those of the program networks (vg...) are ours.
refuse_range_in_use() {
  local inside around used
  inside="$(ip -4 route show table all root "$range")" || die FIREWALL_NO_ROUTES "cannot read the routes"
  around="$(ip -4 route show table all match "$range")" || die FIREWALL_NO_ROUTES "cannot read the routes"
  used="$(printf '%s\n%s\n' "$inside" "$around" | awk 'NF && $1 != "default" && !/ dev vg/')"
  [[ -z "$used" ]] || die FIREWALL_RANGE_IN_USE "a route of this server already uses $range: $used"
}

# Sets `back`: reload the confirmed rules (a copy, confirm may replace the file) or, with none, remove.
way_back() {
  back=(nft delete table inet vigia_programs ';' delete table bridge vigia_programs)
  if [[ -f "$lib_dir/programs.nft" ]] && systemctl is-enabled --quiet "$service"; then
    cp "$lib_dir/programs.nft" "$previous" || die FIREWALL_NO_ROLLBACK "could not keep the rules in use; nothing was changed"
    back=(nft -f "$previous")
  fi
}

load() {
  refuse_range_in_use
  nft -c -f "$rules" || die FIREWALL_RULES_REJECTED "nft does not accept $rules; nothing was changed"
  if [[ "$1" == trial ]]; then
    systemctl stop "$rollback.timer" >/dev/null 2>&1 || true
    way_back
    systemd-run --quiet --on-active="${VIGIA_TRIAL_MIN:-10}min" --unit="$rollback" "${back[@]}" \
      || die FIREWALL_NO_ROLLBACK "could not schedule the way back; nothing was changed"
  fi
  nft -f "$rules" || die FIREWALL_LOAD_FAILED "nft could not load $rules"
  VIGIA_NFT_FILE="$rules" bash "$here/firewall-check.sh"
}

# keep SOURCE TARGET MODE: copies unless both are already the same file.
keep() { [[ "$1" -ef "$2" ]] || install -m "$3" "$1" "$2"; }

# The service loads the copy in lib_dir, so what was just checked has to be there.
put_in_place() {
  install -d -m 755 "$lib_dir" "$systemd_dir" || return 1
  keep "$rules" "$lib_dir/programs.nft" 644 || return 1
  keep "$here/firewall-check.sh" "$lib_dir/firewall-check.sh" 755 || return 1
  # The copy of this script in lib_dir has no unit next to it: the installed one stays.
  [[ ! -f "$here/$service" ]] || keep "$here/$service" "$systemd_dir/$service" 644 || return 1
  systemctl daemon-reload
}

# Enable first, cancel the removal last: if enabling fails, the way back is still on.
confirm() {
  VIGIA_NFT_FILE="$rules" bash "$here/firewall-check.sh"
  put_in_place || die FIREWALL_SERVICE_FAILED "could not install what loads the rules at boot"
  systemctl enable --now "$service" || die FIREWALL_SERVICE_FAILED "could not enable $service"
  systemctl stop "$rollback.timer" >/dev/null 2>&1 || true
  echo "firewall: confirmed, it stays and is loaded at every boot"
}

[[ "${VIGIA_EUID:-$EUID}" -eq 0 ]] || die FIREWALL_NOT_ROOT "run it as root (sudo bash firewall-apply.sh)"
case "${1:-}" in
  "") load now ;;
  --trial) load trial ;;
  --confirm) confirm ;;
  *) echo "Usage: firewall-apply.sh [--trial | --confirm]" >&2; exit 2 ;;
esac
