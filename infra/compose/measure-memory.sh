#!/usr/bin/env bash
# Samples `docker stats` and prints the average and peak memory per container, plus the total
# of the Vigia stack (containers named vigia-*, without the leftover vigia-test-app) and of the rest.
# Usage (on the server): sudo bash measure-memory.sh [duration_seconds=600] [interval_seconds=30]
set -euo pipefail

die() { echo "measure-memory: $1" >&2; exit 1; }
command -v docker >/dev/null 2>&1 || die "docker is not installed"

duration="${1:-600}"
interval="${2:-30}"
[[ "$duration" =~ ^[0-9]+$ && "$interval" =~ ^[0-9]+$ && "$interval" -gt 0 ]] \
  || die "duration and interval must be whole numbers (interval above 0)"

samples="$(mktemp)"
trap 'rm -f "$samples"' EXIT

count=$((duration / interval))
[[ "$count" -ge 1 ]] || count=1
for ((i = 1; i <= count; i++)); do
  # One line per container: "<sample> <name> <MiB used>".
  docker stats --no-stream --format '{{.Name}} {{.MemUsage}}' \
    | awk -v n="$i" '{
        v = $2; unit = v; gsub(/[0-9.]/, "", unit); sub(/[A-Za-z]+$/, "", v)
        mib = (unit == "GiB") ? v * 1024 : (unit == "KiB") ? v / 1024 : (unit == "B") ? v / 1048576 : v
        print n, $1, mib
      }' >>"$samples"
  [[ "$i" -lt "$count" ]] && sleep "$interval"
done

awk -v n="$count" '
  function is_vigia(name) { return name ~ /^vigia-/ && name !~ /^vigia-test-app/ }
  { sum[$2] += $3; if ($3 > max[$2]) max[$2] = $3; names[$2] = 1
    if (is_vigia($2)) v[$1] += $3; else o[$1] += $3 }
  END {
    printf "%-24s %10s %10s\n", "container", "avg MiB", "max MiB"
    for (c in names) printf "%-24s %10.1f %10.1f\n", c, sum[c] / n, max[c]
    for (s in v) { va += v[s] / n; if (v[s] > vm) vm = v[s] }
    for (s in o) { oa += o[s] / n; if (o[s] > om) om = o[s] }
    printf "\n%-24s %10.1f %10.1f\n", "TOTAL vigia stack", va, vm
    printf "%-24s %10.1f %10.1f\n", "TOTAL others", oa, om
  }' "$samples"
