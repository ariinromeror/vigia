#!/usr/bin/env bash
# The separate disk for the databases of installed programs: its own logical volume, so that a full
# demo never fills the disk Vigia lives on. It never formats anything that has something inside.
# Usage: disk.sh plan | create | check
# Test hooks: VIGIA_EUID, VIGIA_VG (also for the test machine), VIGIA_FSTAB, VIGIA_PROGRAMS_DIR.
set -euo pipefail
export LC_ALL=C

name=vigia-programs
size_gb=40
needed_free_gb=50          # the volume and 10 GB of margin in the group
gib=1073741824
min_bytes=$((39 * gib))    # what a 40 GB ext4 shows, at least
dir="${VIGIA_PROGRAMS_DIR:-/var/lib/vigia-programs}"
fstab="${VIGIA_FSTAB:-/etc/fstab}"
backup="$fstab.vigia-bak-programs"

die() { echo "disk: $1: $2" >&2; exit 1; }

# Only for reading: the installer's service cannot write /run, where lvm keeps its lock.
read_lvs() { lvs --nolocking --noheadings "$@"; }

volume_group() {
  local group="${VIGIA_VG:-}" root
  if [[ -z "$group" ]]; then
    root="$(findmnt -no SOURCE /)" || die DISK_NO_GROUP "cannot tell which disk / is on"
    group="$(read_lvs -o vg_name "$root" 2>/dev/null | tr -d ' ')" || group=""
  fi
  [[ -n "$group" ]] || die DISK_NO_GROUP "/ is not on a logical volume (set VIGIA_VG)"
  echo "$group"
}

free_bytes() { vgs --noheadings --units b --nosuffix -o vg_free "$1" | tr -d ' '; }

volume_exists() { lvs "$1/$name" >/dev/null 2>&1; }

fstab_line() {
  echo "/dev/$1/$name $dir ext4 defaults,nofail,nodev,nosuid,noexec,x-systemd.device-timeout=30s,x-systemd.before=docker.service 0 2"
}

# Prints why the disk is not as it should be and returns 1, or returns 0.
disk_problem() {
  local group="$1" source options bytes option
  source="$(findmnt -no SOURCE --mountpoint "$dir")" || { echo "$dir is not a mount"; return 1; }
  [[ "$(read_lvs -o vg_name,lv_name "$source" 2>/dev/null | xargs)" == "$group $name" ]] \
    || { echo "$dir is not mounted from $group/$name"; return 1; }
  options="$(findmnt -no OPTIONS --mountpoint "$dir")"
  for option in nodev nosuid noexec; do
    [[ ",$options," == *",$option,"* ]] || { echo "$dir is mounted without $option"; return 1; }
  done
  bytes="$(findmnt -bno SIZE --mountpoint "$dir")"
  ((bytes >= min_bytes)) || { echo "$dir has less than 39 GB"; return 1; }
}

cmd_check() {
  local group problem
  group="$(volume_group)"
  problem="$(disk_problem "$group")" || die PROGRAMS_DISK_MISSING "$problem"
  echo PROGRAMS_DISK_OK
}

cmd_plan() {
  local group free
  group="$(volume_group)"
  free="$(free_bytes "$group")"
  echo "group $group, $((free / gib)) GB free"
  if disk_problem "$group" >/dev/null; then echo "$name is already in place: nothing to do"; return 0; fi
  volume_exists "$group" && { echo "$name exists but is not in place: create will not touch it"; return 0; }
  echo "create would make $name ($size_gb GB, ext4) in $group and mount it on $dir"
  echo "and add to $fstab: $(fstab_line "$group")"
}

# Undoes what this run made, and only that.
made_dir=""
undo() {
  trap - EXIT
  set +e
  findmnt -no SOURCE --mountpoint "$dir" >/dev/null && umount "$dir"
  cp -p "$backup" "$fstab"
  systemctl daemon-reload
  lvremove -y "$1/$name" >/dev/null
  [[ -z "$made_dir" ]] || rmdir "$dir"
  die DISK_CREATE_FAILED "nothing was left behind; the reason is above"
}

cmd_create() {
  local group device found
  [[ "${VIGIA_EUID:-$EUID}" -eq 0 ]] || die DISK_NOT_ROOT "run it as root (sudo bash disk.sh create)"
  group="$(volume_group)"
  device="/dev/$group/$name"
  if disk_problem "$group" >/dev/null && grep -qxF "$(fstab_line "$group")" "$fstab"; then
    echo PROGRAMS_DISK_OK
    return 0
  fi
  if volume_exists "$group"; then
    found=0
    blkid -p "$device" >/dev/null || found=$?
    [[ "$found" -ne 2 ]] || die DISK_VOLUME_EXISTS "$group/$name exists and is empty; it was not made by this run"
    die DISK_NOT_EMPTY "$group/$name has something inside; it is not touched"
  fi
  awk -v d="$dir" '$1 !~ /^#/ && $2 == d {found = 1} END {exit !found}' "$fstab" \
    && die DISK_FSTAB_TAKEN "$fstab already mounts something on $dir"
  [[ ! -d "$dir" || -z "$(ls -A "$dir")" ]] || die DISK_FOLDER_NOT_EMPTY "$dir has files in it"
  (($(free_bytes "$group") >= needed_free_gb * gib)) \
    || die DISK_NO_SPACE "$group needs $needed_free_gb GB free"

  cp -p "$fstab" "$backup"
  # </dev/null: if lvcreate asks a question the answer is no, and it cannot eat the caller's input.
  lvcreate -n "$name" -L "${size_gb}G" "$group" </dev/null >/dev/null \
    || die DISK_CREATE_FAILED "lvcreate did not make the volume"
  # shellcheck disable=SC2064  # the group is fixed now
  trap "undo '$group'" EXIT
  trap 'exit 1' HUP INT TERM

  found=0
  blkid -p "$device" >/dev/null || found=$?
  [[ "$found" -eq 2 ]] || exit 1   # something inside, or blkid could not look: no format
  mkfs.ext4 -q -L "$name" "$device"
  [[ -d "$dir" ]] || { install -d -m 711 "$dir"; made_dir=1; }
  fstab_line "$group" >>"$fstab"
  systemctl daemon-reload
  findmnt --verify --tab-file "$fstab" >&2
  mount --fstab "$fstab" "$dir"
  chmod 711 "$dir"
  cmd_check
  trap - EXIT
}

case "${1:-}" in
  plan) cmd_plan ;;
  create) cmd_create ;;
  check) cmd_check ;;
  *) die DISK_USAGE "usage: disk.sh plan | create | check" ;;
esac
