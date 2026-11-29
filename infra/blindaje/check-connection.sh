#!/usr/bin/env bash
# Run on the Mint (no sudo). Checks the link to the server and its health.
# Usage: check-connection.sh [--require-tailscale]
# Exit code 1 if any check FAILs.
set -euo pipefail

HOST="${HOST:-homelab}"
KEY_FILE="${KEY_FILE:-$HOME/.ssh/homelab_ed25519}"
EXIT_CODE=0

pass() { echo "PASS $1 $2"; }
warn() { echo "AVISO $1 $2"; }
fail() { echo "FAIL $1 $2"; EXIT_CODE=1; }

# --- pure functions (tested with bats) ---

classify_temp() { # MILLIDEGREES -> OK|WARN|FAIL
  local t="$1"
  if   (( t >= 90000 )); then echo FAIL
  elif (( t >= 80000 )); then echo WARN
  else echo OK; fi
}

battery_health() { # FULL DESIGN -> PERCENT
  echo $(( $1 * 100 / $2 ))
}

classify_battery() { # STATUS CAPACITY HEALTH -> OK|WARN|FAIL
  local status="$1" cap="$2" health="$3"
  if [[ "$status" == "Discharging" ]] && (( cap < 20 )); then echo FAIL
  elif [[ "$status" == "Discharging" ]] || (( health < 60 )); then echo WARN
  else echo OK; fi
}

in_tailscale_range() { # IP -> 0 if inside 100.64.0.0/10
  local a b _ _
  IFS=. read -r a b _ _ <<< "$1"
  [[ "$a" == "100" ]] && (( b >= 64 && b <= 127 ))
}

# --- checks ---

check_key_loaded() { # C1
  local fp
  fp="$(ssh-keygen -lf "$KEY_FILE" 2>/dev/null | awk '{print $2}')"
  if [[ -n "$fp" ]] && ssh-add -l 2>/dev/null | grep -qF "$fp"; then
    pass C1 "key loaded in agent"
  else
    fail C1 "key not loaded: run ssh-add $KEY_FILE"
    return 1
  fi
}

# Runs on the server (POSIX sh). Prints key=value lines.
remote_probe() {
  cat <<'PROBE'
echo "whoami=$(whoami)"
echo "conn=$SSH_CONNECTION"
max=""
for h in /sys/class/hwmon/hwmon*; do
  [ "$(cat "$h/name" 2>/dev/null)" = coretemp ] || continue
  for t in "$h"/temp*_input; do
    v=$(cat "$t" 2>/dev/null) || continue
    [ -z "$max" ] || [ "$v" -gt "$max" ] && max=$v
  done
done
if [ -z "$max" ]; then
  for t in /sys/class/thermal/thermal_zone*/temp; do
    v=$(cat "$t" 2>/dev/null) || continue
    [ -z "$max" ] || [ "$v" -gt "$max" ] && max=$v
  done
fi
echo "temp=$max"
for b in /sys/class/power_supply/BAT*; do
  [ -d "$b" ] || continue
  echo "bat_status=$(cat "$b/status" 2>/dev/null)"
  echo "bat_cap=$(cat "$b/capacity" 2>/dev/null)"
  if [ -r "$b/energy_full" ]; then
    echo "bat_full=$(cat "$b/energy_full")"; echo "bat_design=$(cat "$b/energy_full_design")"
  elif [ -r "$b/charge_full" ]; then
    echo "bat_full=$(cat "$b/charge_full")"; echo "bat_design=$(cat "$b/charge_full_design")"
  fi
  break
done
PROBE
}

get() { # KEY -> value from probe output
  grep "^$1=" <<< "$PROBE_OUT" | head -n1 | cut -d= -f2- || true
}

main() {
  local require_ts=0
  [[ "${1:-}" == "--require-tailscale" ]] && require_ts=1

  check_key_loaded || true

  # C2: connection
  if ! ssh -o BatchMode=yes -o ConnectTimeout=5 "$HOST" true 2>/dev/null; then
    fail C2 "cannot connect to $HOST"
    echo "Skipping C3-C6 (no connection)."
    return 1
  fi
  pass C2 "connected to $HOST"
  PROBE_OUT="$(remote_probe | ssh -T -o BatchMode=yes -o ConnectTimeout=5 "$HOST" sh)"

  # C3: remote user
  local want got
  want="$(ssh -T -G "$HOST" 2>/dev/null | awk '$1=="user"{print $2}')"
  got="$(get whoami)"
  if [[ "$want" == "$got" ]]; then pass C3 "remote user matches ssh config"
  else fail C3 "remote user '$got' differs from config user '$want'"; fi

  # C4: Tailscale address
  local conn srv
  conn="$(get conn)"
  srv="$(awk '{print $3}' <<< "$conn")"
  if [[ -n "$srv" ]] && in_tailscale_range "$srv"; then pass C4 "connected through Tailscale"
  elif (( require_ts )); then fail C4 "not connected through Tailscale"
  else warn C4 "not connected through Tailscale (OK until Step 7)"; fi

  # C5: temperature
  local temp cls
  temp="$(get temp)"
  if [[ -z "$temp" ]]; then warn C5 "no temperature sensor found"
  else
    cls="$(classify_temp "$temp")"
    case "$cls" in
      OK)   pass C5 "max temperature $((temp / 1000)) C" ;;
      WARN) warn C5 "temperature high: $((temp / 1000)) C" ;;
      FAIL) fail C5 "temperature critical: $((temp / 1000)) C" ;;
    esac
  fi

  # C6: battery
  local st cap full design health=100
  st="$(get bat_status)"; cap="$(get bat_cap)"
  full="$(get bat_full)"; design="$(get bat_design)"
  if [[ -z "$st" ]]; then warn C6 "no battery found"
  else
    [[ -n "$full" && -n "$design" && "$design" != 0 ]] && health="$(battery_health "$full" "$design")"
    cls="$(classify_battery "$st" "$cap" "$health")"
    case "$cls" in
      OK)   pass C6 "battery $cap% $st, health $health%" ;;
      WARN) warn C6 "battery $cap% $st, health $health%" ;;
      FAIL) fail C6 "battery $cap% $st, health $health%" ;;
    esac
  fi
  return "$EXIT_CODE"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  main "$@"
fi
