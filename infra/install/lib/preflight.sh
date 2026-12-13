# shellcheck shell=bash
# Pre-flight checks. They only look at the machine; they never change anything.
# Test hooks: VIGIA_EUID, VIGIA_OS_RELEASE, VIGIA_DOCKER_DIR, VIGIA_FORCE.

GIB=1073741824

# version_ge A B: true when A >= B, comparing each dot-separated part as a number.
version_ge() {
  local i
  local -a a b
  IFS=. read -ra a <<<"$1"
  IFS=. read -ra b <<<"$2"
  for i in 0 1 2; do
    local x=$((10#${a[i]:-0})) y=$((10#${b[i]:-0}))
    ((x > y)) && return 0
    ((x < y)) && return 1
  done
  return 0
}

check_root() {
  [[ "${VIGIA_EUID:-$EUID}" -eq 0 ]] || die INSTALL_NOT_ROOT "run the installer as root: sudo bash install.sh"
}

check_tools() {
  local tool
  for tool in openssl curl tar sha256sum; do
    command -v "$tool" >/dev/null 2>&1 || die INSTALL_MISSING_TOOL "$tool is not installed; install it with your package manager (apt install $tool)"
  done
}

check_os() {
  local id version_id
  local file="${VIGIA_OS_RELEASE:-/etc/os-release}"
  id="$(sed -n 's/^ID=//p' "$file" 2>/dev/null | head -n1 | tr -d '"')"
  version_id="$(sed -n 's/^VERSION_ID=//p' "$file" 2>/dev/null | head -n1 | tr -d '"')"
  case "$id:$version_id" in
    debian:12 | debian:13) return 0 ;;
    ubuntu:*.04)
      (( 10#${version_id%%.*} % 2 == 0 )) && return 0 ;;
  esac
  [[ "${VIGIA_FORCE:-0}" == 1 ]] || die INSTALL_OS_UNSUPPORTED \
    "$id $version_id is untested; Vigia supports Ubuntu LTS and Debian 12 or 13. Run again with --force to try anyway"
  warn "$id $version_id is untested; going on because of --force"
}

check_memory() {
  local bytes
  bytes="$(free -b | awk '/^Mem:/ {print $2}')"
  ((bytes >= GIB * 18 / 10)) || die INSTALL_LOW_MEMORY "this server has less than 1.8 GiB of memory; Vigia needs at least 2 GB"
  ((bytes >= GIB * 35 / 10)) || warn "memory is under 3.5 GiB; Vigia will run but with little room"
}

check_disk() {
  local dir="${VIGIA_DOCKER_DIR:-/var/lib/docker}" bytes
  [[ -d "$dir" ]] || dir="$(dirname "$dir")"
  bytes="$(df -B1 --output=avail "$dir" | tail -n1 | tr -d ' ')"
  ((bytes >= GIB * 10)) || die INSTALL_LOW_DISK "less than 10 GiB free for Docker in $dir; free some space and run again"
  ((bytes >= GIB * 20)) || warn "free disk for Docker is under 20 GiB; backups and images may fill it"
}

check_docker() {
  local docker_v compose_v
  docker_v="$(docker version --format '{{.Server.Version}}' 2>/dev/null)" || docker_v=""
  if [[ -z "$docker_v" ]] || ! version_ge "$docker_v" 24; then
    die INSTALL_NO_DOCKER "Docker Engine 24 or newer is required and must be running (docs.docker.com/engine/install)"
  fi
  compose_v="$(docker compose version --short 2>/dev/null)" || compose_v=""
  if [[ -z "$compose_v" ]] || ! version_ge "${compose_v#v}" 2.24; then
    die INSTALL_NO_COMPOSE "Docker Compose v2.24 or newer is required (install the docker-compose-plugin package)"
  fi
}

# Prints the Tailscale IPv4. Call it as: ts_ip="$(tailscale_ip)" || exit.
tailscale_ip() { tailscale ip -4 2>/dev/null | head -n1; }

check_tailscale() {
  command -v tailscale >/dev/null 2>&1 || die INSTALL_NO_TAILSCALE "Tailscale is not installed (tailscale.com/download)"
  [[ -n "$(tailscale_ip)" ]] || die INSTALL_TAILSCALE_DOWN "Tailscale has no IPv4 address; run 'sudo tailscale up' and try again"
}

check_port() {
  local ip
  ip="$(tailscale_ip)"
  if ss -Hltn "sport = :443" 2>/dev/null | grep -Eq "(^|[[:space:]])(${ip//./\\.}|0\.0\.0\.0|\*|\[::\]):443[[:space:]]"; then
    die INSTALL_PORT_BUSY "port 443 is already in use on $ip; stop what uses it and run again"
  fi
}

# The first HTTPS name Tailscale offers for this machine; fails when HTTPS is off.
ts_cert_domain() {
  local flat domains
  flat="$(tailscale status --json 2>/dev/null | tr -d ' \n')"
  domains="$(printf '%s' "$flat" | grep -o '"CertDomains":\[[^]]*\]' | grep -o '"[^"]*\.[^"]*"' | head -n1 | tr -d '"')"
  [[ -n "$domains" ]] || return 1
  printf '%s\n' "$domains"
}

check_ts_https() {
  ts_cert_domain >/dev/null || die INSTALL_TS_HTTPS_OFF \
    "HTTPS is not enabled for your tailnet. Open login.tailscale.com/admin/dns, turn on 'HTTPS Certificates', then run the installer again"
}

run_preflight() {
  check_root
  check_tools
  check_os
  check_memory
  check_disk
  check_docker
  check_tailscale
  check_port
}
