#!/usr/bin/env bash
# Makes the test machine look like the real server. Run it INSIDE the machine, as root:
#   start-test-vm.sh ssh 'sudo bash -s' < tools/vm/server-like.sh
# Official Docker one version behind, ufw closed except ssh, Tailscale's forward chain and a
# stand-in tailscale0 (a veth pair whose other end is a "device" at 100.64.0.99). With a second disk
# (VIGIA_VM_DATA_GB) it also makes the group "ubuntu-vg" on it. Idempotent.
set -euo pipefail
export LC_ALL=C DEBIAN_FRONTEND=noninteractive

[[ $EUID -eq 0 ]] || { echo "SERVER_LIKE_NOT_ROOT: run it as root" >&2; exit 1; }
apt-get update -qq
apt-get install -y -qq ca-certificates curl ufw iptables python3 lvm2 >/dev/null

data=/dev/disk/by-id/virtio-vigiadata
if [[ -e "$data" ]] && ! vgs ubuntu-vg >/dev/null 2>&1; then
  pvcreate -q "$data" >/dev/null
  vgcreate -q ubuntu-vg "$data" >/dev/null
fi

install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
# shellcheck disable=SC1091
codename="$(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")"
printf 'Types: deb\nURIs: https://download.docker.com/linux/ubuntu\nSuites: %s\nComponents: stable\nArchitectures: %s\nSigned-By: /etc/apt/keyrings/docker.asc\n' \
  "$codename" "$(dpkg --print-architecture)" >/etc/apt/sources.list.d/docker.sources
apt-get update -qq

if ! command -v docker >/dev/null; then
  previous="$(apt-cache madison docker-ce | awk 'NR == 2 {print $3}')"
  [[ -n "$previous" ]] || { echo "SERVER_LIKE_NO_PREVIOUS: the repository has only one docker-ce" >&2; exit 1; }
  apt-get install -y -qq "docker-ce=$previous" "docker-ce-cli=$previous" containerd.io \
    docker-buildx-plugin docker-compose-plugin >/dev/null
fi

# A Docker server usually filters bridged traffic with the IP rules too; a fresh one may not yet.
modprobe br_netfilter
echo br_netfilter >/etc/modules-load.d/vigia-test-br-netfilter.conf

ufw default deny incoming >/dev/null
ufw allow OpenSSH >/dev/null
ufw --force enable >/dev/null

if ! ip netns list | grep -qw tsdev; then
  ip netns add tsdev
  ip link add tailscale0 type veth peer name tsdev0 netns tsdev
  ip addr add 100.64.0.1/24 dev tailscale0
  ip link set tailscale0 up
  ip -n tsdev addr add 100.64.0.99/24 dev tsdev0
  ip -n tsdev link set tsdev0 up
  ip -n tsdev link set lo up
  ip -n tsdev route add default via 100.64.0.1
fi
systemctl is-active --quiet tsdev-web || systemd-run --quiet --unit=tsdev-web \
  ip netns exec tsdev python3 -m http.server 80 --bind 100.64.0.99 --directory /usr/share/doc/ufw

# Tailscale puts its own chain first in FORWARD.
iptables -nL ts-forward >/dev/null 2>&1 || iptables -N ts-forward
iptables -C ts-forward -o tailscale0 -j ACCEPT 2>/dev/null || iptables -A ts-forward -o tailscale0 -j ACCEPT
iptables -D FORWARD -j ts-forward 2>/dev/null || true
iptables -I FORWARD 1 -j ts-forward

echo "server-like: $(docker version --format 'docker {{.Server.Version}}'), ufw on, tailscale0 up"
