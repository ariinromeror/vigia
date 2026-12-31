#!/usr/bin/env bash
# Tries, from inside program networks, what a program could reach. Run it as root on the test machine
# (or on the server): creates a closed and an open network like the ones of the programs, probes from
# one container in each, prints a table and removes everything it made.
#   start-test-vm.sh ssh 'sudo bash -s' < tools/vm/firewall-probe.sh
# VIGIA_PROBE_TARGETS="name=ip:port ..." replaces the default extra targets (the stand-in device).
set -euo pipefail
export LC_ALL=C

[[ $EUID -eq 0 ]] || { echo "PROBE_NOT_ROOT: run it as root" >&2; exit 1; }
image=alpine:3
closed=vgprobe-closed open=vgprobe-open
containers=("$closed-peer" "$closed-probe" "$open-peer" "$open-probe")
for name in "$closed" "$open"; do
  ! docker network inspect "$name" >/dev/null 2>&1 || { echo "PROBE_LEFTOVERS: the network $name exists" >&2; exit 1; }
done

had_image=""
docker image inspect "$image" >/dev/null 2>&1 </dev/null && had_image=1
cleanup() {
  docker rm -f "${containers[@]}" >/dev/null 2>&1 </dev/null || true
  docker network rm "$closed" "$open" >/dev/null 2>&1 </dev/null || true
  [[ -n "$had_image" ]] || docker rmi "$image" >/dev/null 2>&1 </dev/null || true
}
trap cleanup EXIT

[[ -n "$had_image" ]] || docker pull -q "$image" >/dev/null </dev/null
docker network create --internal --subnet 10.201.0.0/27 -o com.docker.network.bridge.name=vgc-a \
  -o com.docker.network.bridge.gateway_mode_ipv4=isolated "$closed" >/dev/null
docker network create --subnet 10.201.64.0/27 -o com.docker.network.bridge.name=vgo-a "$open" >/dev/null

address() { docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$1" </dev/null; }
for net in "$closed" "$open"; do
  docker run -d --name "$net-peer" --network "$net" "$image" nc -lk -p 8000 -e cat >/dev/null </dev/null
done
docker run -d --name "$closed-probe" --network "$closed" "$image" sleep 600 >/dev/null </dev/null
docker run -d --name "$open-probe" --network "$open" --dns 1.1.1.1 "$image" sleep 600 >/dev/null </dev/null
closed_peer="$(address "$closed-peer")" open_peer="$(address "$open-peer")"

tailscale_ip="$(ip -4 -o addr show tailscale0 | awk '{split($4, a, "/"); print a[1]; exit}')"
github="$(getent ahostsv4 github.com | awk '{print $1; exit}')"
[[ -n "$tailscale_ip" && -n "$github" ]] || { echo "PROBE_NO_TARGET: no tailscale0 address or no github.com" >&2; exit 1; }

# "id host port" lines. "name" as port means: resolve that name.
# The closed network has no address of the server on it, so both try the gateway of the open one.
common=("host-gateway 10.201.64.1 22" "host-tailscale $tailscale_ip 22"
  "internet-443 1.1.1.1 443" "github-ssh $github 22" "dns-name example.com name" "ipv6-443 2606:4700:4700::1111 443")
for extra in ${VIGIA_PROBE_TARGETS:-tailscale-device=100.64.0.99:80}; do
  target="${extra#*=}"
  common+=("${extra%%=*} ${target%:*} ${target##*:}")
done

# Runs inside a container: every target at once, one "id result" line each.
# shellcheck disable=SC2016  # expanded by the shell inside the container
inner='
probe() {
  if [ "$3" = name ]; then timeout 8 nslookup -type=a "$2" >/dev/null 2>&1; else timeout 6 nc -z -w 4 "$2" "$3" >/dev/null 2>&1; fi \
    && echo "$1 OPEN" || echo "$1 blocked"
}
while read -r id host port; do probe "$id" "$host" "$port" & done
wait'

probe_from() { # container own_peer other_peer
  printf '%s\n' "same-network $2 8000" "other-network $3 8000" "${common[@]}" | docker exec -i "$1" sh -c "$inner"
}
results="$(mktemp -d)"
probe_from "$closed-probe" "$closed_peer" "$open_peer" >"$results/closed" &
probe_from "$open-probe" "$open_peer" "$closed_peer" >"$results/open" &
wait

echo "bridge filtering: $(sysctl -n net.bridge.bridge-nf-call-iptables 2>/dev/null || echo off)"
result() { awk -v id="$2" '$1 == id {print $2}' "$results/$1"; }
printf '%-22s %-8s %-8s\n' target closed open
for id in same-network other-network "${common[@]%% *}"; do
  printf '%-22s %-8s %-8s\n' "$id" "$(result closed "$id")" "$(result open "$id")"
done
rm -rf "$results"

echo "from the default Docker network:"
for pair in "closed-peer $closed_peer" "open-peer $open_peer"; do
  read -r label ip <<<"$pair"
  if docker run --rm "$image" timeout 6 nc -z -w 4 "$ip" 8000 >/dev/null 2>&1 </dev/null; then
    echo "  $label OPEN"
  else
    echo "  $label blocked"
  fi
done
