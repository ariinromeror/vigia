#!/usr/bin/env bash
# Test server for the Vigia installer: a clean Ubuntu LTS machine under QEMU/KVM.
#   start-test-vm.sh [start] [--fresh]   start it (--fresh deletes the disk first)
#   start-test-vm.sh stop                shut it down
#   start-test-vm.sh status              say if it runs
#   start-test-vm.sh ssh [command...]    log in (port 2222 on this computer)
# Settings: VIGIA_VM_DIR, VIGIA_VM_KEY (public key), VIGIA_VM_RELEASE (Ubuntu codename), VIGIA_VM_PORT,
# VIGIA_VM_DATA_GB (adds a second, empty disk of that size, serial "vigiadata").
set -euo pipefail

die() { printf '%s: %s\n' "$1" "$2" >&2; exit 1; }

dir="${VIGIA_VM_DIR:-$HOME/.cache/vigia-vm}"
key_file="${VIGIA_VM_KEY:-$HOME/.ssh/id_ed25519.pub}"
codename="${VIGIA_VM_RELEASE:-resolute}"   # Ubuntu 26.04 LTS, the release of the author's server
port="${VIGIA_VM_PORT:-2222}"
image_url="https://cloud-images.ubuntu.com/$codename/current"
image_name="$codename-server-cloudimg-amd64.img"
pidfile="$dir/qemu.pid"
data_gb="${VIGIA_VM_DATA_GB:-}"

is_running() { [[ -f "$pidfile" ]] && kill -0 "$(cat "$pidfile")" 2>/dev/null; }

ssh_vm() {
  ssh -p "$port" -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR tester@127.0.0.1 "$@"
}

check_tools() {
  local tool
  for tool in qemu-system-x86_64 qemu-img genisoimage curl sha256sum; do
    command -v "$tool" >/dev/null 2>&1 || die VM_MISSING_TOOL "$tool is not installed (sudo apt install qemu-system-x86 qemu-utils genisoimage curl)"
  done
  [[ -w /dev/kvm ]] || die VM_NO_KVM "/dev/kvm is not usable by this user (add the user to the kvm group)"
  [[ -f "$key_file" ]] || die VM_NO_KEY "public key $key_file not found (set VIGIA_VM_KEY)"
}

# The machine takes 2 GB; the rest of the computer needs room to breathe.
check_memory() {
  local available_mb
  available_mb="$(free -m | awk '/^Mem:/ {print $7}')"
  ((available_mb >= 4096)) || die VM_LOW_MEMORY "only ${available_mb} MB of memory available; need 4096 MB. Close programs and try again"
}

# Downloads the Ubuntu cloud image once and checks it against Canonical's SHA256SUMS every time.
fetch_image() {
  mkdir -p "$dir"
  local sums="$dir/SHA256SUMS.$codename"
  curl -fsSL "$image_url/SHA256SUMS" -o "$sums" || die VM_DOWNLOAD_FAILED "could not download $image_url/SHA256SUMS"
  local expected
  expected="$(awk -v n="*$image_name" '$2 == n {print $1}' "$sums")"
  [[ -n "$expected" ]] || die VM_DOWNLOAD_FAILED "$image_name is not listed in $image_url/SHA256SUMS"
  if [[ "$(sha256sum "$dir/$image_name" 2>/dev/null | cut -d' ' -f1)" != "$expected" ]]; then
    echo "Downloading $image_name (about 600 MB)"
    curl -fL "$image_url/$image_name" -o "$dir/$image_name.part" || die VM_DOWNLOAD_FAILED "could not download the image"
    mv "$dir/$image_name.part" "$dir/$image_name"
  fi
  [[ "$(sha256sum "$dir/$image_name" | cut -d' ' -f1)" == "$expected" ]] \
    || die VM_IMAGE_CHECKSUM "the image does not match Canonical's SHA256SUMS; delete $dir/$image_name and try again"
}

# Disk of 20 GB on top of the cloud image; cloud-init sets the user, the key and the name.
make_disk() {
  qemu-img create -q -f qcow2 -F qcow2 -b "$dir/$image_name" "$dir/disk.qcow2" 20G
  local seed
  seed="$(mktemp -d)"
  cat >"$seed/user-data" <<USERDATA
#cloud-config
hostname: vigia-test
ssh_pwauth: false
users:
  - name: tester
    shell: /bin/bash
    sudo: ALL=(ALL) NOPASSWD:ALL
    ssh_authorized_keys:
      - $(cat "$key_file")
USERDATA
  printf 'instance-id: vigia-test-%s\nlocal-hostname: vigia-test\n' "$(date +%s)" >"$seed/meta-data"
  genisoimage -quiet -output "$dir/seed.iso" -volid cidata -joliet -rock "$seed/user-data" "$seed/meta-data"
  rm -rf "$seed"
}

wait_for_ssh() {
  local _
  echo "Waiting for the machine to answer on ssh (up to 3 minutes)"
  for _ in $(seq 1 36); do
    ssh_vm -o ConnectTimeout=3 true 2>/dev/null && { echo "Ready: $0 ssh"; return 0; }
    sleep 5
  done
  die VM_NO_SSH "no ssh after 3 minutes; look at $dir/console.log"
}

cmd_start() {
  local fresh=""
  [[ "${1:-}" != --fresh ]] || fresh=1
  check_tools
  if is_running; then
    [[ -z "$fresh" ]] || die VM_RUNNING "the machine is running; stop it first: $0 stop"
    echo "Already running (pid $(cat "$pidfile"))"
    return 0
  fi
  check_memory
  fetch_image
  if [[ -n "$fresh" || ! -f "$dir/disk.qcow2" ]]; then
    rm -f "$dir/disk.qcow2" "$dir/seed.iso" "$dir/data.qcow2"
    make_disk
  fi
  local data_disk=()
  if [[ -n "$data_gb" ]]; then
    [[ -f "$dir/data.qcow2" ]] || qemu-img create -q -f qcow2 "$dir/data.qcow2" "${data_gb}G"
    data_disk=(-drive "file=$dir/data.qcow2,if=none,id=data,format=qcow2" -device "virtio-blk-pci,drive=data,serial=vigiadata,addr=0x10")   # a late slot, so the machine boots from the first disk
  fi
  qemu-system-x86_64 -machine q35,accel=kvm -cpu host -m 2048 -smp 2 \
    -drive "file=$dir/disk.qcow2,if=virtio,format=qcow2" \
    -drive "file=$dir/seed.iso,if=virtio,format=raw,readonly=on" \
    "${data_disk[@]}" \
    -netdev "user,id=n0,hostfwd=tcp:127.0.0.1:$port-:22" -device virtio-net-pci,netdev=n0 \
    -display none -serial "file:$dir/console.log" -pidfile "$pidfile" -daemonize
  wait_for_ssh
}

cmd_stop() {
  is_running || { echo "Not running"; return 0; }
  ssh_vm 'sudo poweroff' 2>/dev/null || true
  local _
  for _ in $(seq 1 12); do is_running || { echo "Stopped"; return 0; }; sleep 2; done
  kill "$(cat "$pidfile")"
  echo "Stopped (forced)"
}

case "${1:-start}" in
  start) shift || true; cmd_start "$@" ;;
  --fresh) cmd_start --fresh ;;
  stop) cmd_stop ;;
  status) is_running && echo "Running (pid $(cat "$pidfile"), ssh port $port)" || echo "Not running" ;;
  ssh) shift; ssh_vm "$@" ;;
  *) die VM_USAGE "usage: $0 [start] [--fresh] | stop | status | ssh [command...]" ;;
esac
