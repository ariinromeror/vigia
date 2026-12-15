#!/usr/bin/env bash
# Samples `docker stats` and prints the average and peak memory and CPU per container, plus the
# total of the Vigia stack (containers named vigia-*) and of the rest; the leftover vigia-test-app and the vigia-traffic-sim load generator count in neither.
# CPU is in % of one core (as docker shows it); the stack total is also given in % of the whole machine.
# Usage (on the server): sudo bash measure-usage.sh [duration_seconds=600] [interval_seconds=30]
set -euo pipefail
export LC_ALL=C   # dot as decimal separator whatever the system language

die() { echo "measure-usage: $1" >&2; exit 1; }
command -v docker >/dev/null 2>&1 || die "docker is not installed"

duration="${1:-600}"
interval="${2:-30}"
[[ "$duration" =~ ^[0-9]+$ && "$interval" =~ ^[0-9]+$ && "$interval" -gt 0 ]] \
  || die "duration and interval must be whole numbers (interval above 0)"

cores="$(nproc 2>/dev/null || echo 1)"
samples="$(mktemp)"
trap 'rm -f "$samples"' EXIT

count=$((duration / interval))
[[ "$count" -ge 1 ]] || count=1
for ((i = 1; i <= count; i++)); do
  # One line per container: "<sample> <name> <MiB used> <CPU % of one core>".
  docker stats --no-stream --format '{{.Name}} {{.CPUPerc}} {{.MemUsage}}' \
    | awk -v n="$i" '{
        cpu = $2; sub(/%$/, "", cpu)
        v = $3; unit = v; gsub(/[0-9.]/, "", unit); sub(/[A-Za-z]+$/, "", v)
        mib = (unit == "GiB") ? v * 1024 : (unit == "KiB") ? v / 1024 : (unit == "B") ? v / 1048576 : v
        print n, $1, mib, cpu
      }' >>"$samples"
  [[ -s "$samples" ]] || die "docker stats returned no containers"
  [[ "$i" -lt "$count" ]] && sleep "$interval"
done

awk -v n="$count" -v cores="$cores" '
  function is_leftover(name) { return name ~ /^vigia-(test-app|traffic-sim)/ }
  function is_vigia(name) { return name ~ /^vigia-/ }
  { m[$2] += $3; c[$2] += $4; names[$2] = 1
    if ($3 > mmax[$2]) mmax[$2] = $3
    if ($4 > cmax[$2]) cmax[$2] = $4
    if (is_leftover($2)) next   # shown in the table, counted in no total
    if (is_vigia($2)) { vm[$1] += $3; vc[$1] += $4 } else { om[$1] += $3; oc[$1] += $4 } }
  function totals(mem, cpu, tag,    s) {
    for (s in mem) { ma += mem[s] / n; if (mem[s] > mm) mm = mem[s]
                     ca += cpu[s] / n; if (cpu[s] > cm) cm = cpu[s] }
    printf "%-24s %10.1f %10.1f %10.1f %10.1f\n", "TOTAL " tag, ma, mm, ca, cm
    TA = ca; TM = cm
  }
  END {
    printf "%-24s %10s %10s %10s %10s\n", "container", "avg MiB", "max MiB", "avg CPU%", "max CPU%"
    for (x in names) printf "%-24s %10.1f %10.1f %10.1f %10.1f\n", x, m[x] / n, mmax[x], c[x] / n, cmax[x]
    print ""
    totals(vm, vc, "vigia stack"); stackA = TA; stackM = TM
    ma = mm = ca = cm = 0
    totals(om, oc, "others")
    printf "\n%-24s %10s %10s\n", "", "avg CPU%", "max CPU%"
    printf "%-24s %10.1f %10.1f\n", "TOTAL vigia stack (% of machine, " cores " cores)", stackA / cores, stackM / cores
  }' "$samples"
