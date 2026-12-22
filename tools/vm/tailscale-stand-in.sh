#!/usr/bin/env bash
# Stand-in for tailscale: ONLY for the test machine of tools/vm, never on a server. It lets the
# installer and `vigia update` run on a machine that is not in a tailnet. It answers only the three
# commands Vigia calls; anything else fails with TS_STAND_IN_UNKNOWN.
# Install (on the test machine): sudo bash tailscale-stand-in.sh install
set -euo pipefail

ip_address="100.64.0.10"
domain="panel.example.test"
unit="vigia-test-tailscale0.service"

die() { echo "$1: $2" >&2; exit 2; }

# A dummy tailscale0 interface with the address, recreated on every boot before Docker starts.
install_stand_in() {
  [[ $EUID -eq 0 ]] || die TS_STAND_IN_NOT_ROOT "run it as root"
  ! command -v tailscaled >/dev/null 2>&1 || die TS_STAND_IN_REAL_TAILSCALE "this machine has the real Tailscale"
  install -m 755 "${BASH_SOURCE[0]}" /usr/local/bin/tailscale
  cat >"/etc/systemd/system/$unit" <<UNIT
[Unit]
Description=Test machine only: dummy tailscale0 interface
Before=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/bin/sh -c 'ip link show tailscale0 >/dev/null 2>&1 || ip link add tailscale0 type dummy'
ExecStart=/bin/sh -c 'ip addr replace $ip_address/32 dev tailscale0 && ip link set tailscale0 up'

[Install]
WantedBy=multi-user.target
UNIT
  systemctl daemon-reload
  systemctl enable --now "$unit"
  echo "tailscale stand-in installed"
}

# A self-signed certificate for the asked domain, 30 days.
make_cert() {
  local cert="" key="" name=""
  while (($#)); do
    case "$1" in
      --cert-file) cert="${2:-}"; shift 2 ;;
      --key-file) key="${2:-}"; shift 2 ;;
      *) name="$1"; shift ;;
    esac
  done
  [[ -n "$cert" && -n "$key" && -n "$name" ]] || die TS_STAND_IN_UNKNOWN "cert needs --cert-file, --key-file and a domain"
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 30 \
    -subj "/CN=$name" -addext "subjectAltName=DNS:$name" -keyout "$key" -out "$cert" 2>/dev/null
}

case "$*" in
  install) install_stand_in ;;
  "ip -4") echo "$ip_address" ;;
  "status --json")
    printf '{"BackendState":"Running","CertDomains":["%s"],"Self":{"HostName":"vigia-test","TailscaleIPs":["%s"]},"Peer":{}}\n' \
      "$domain" "$ip_address" ;;
  "cert "*) shift; make_cert "$@" ;;
  *) die TS_STAND_IN_UNKNOWN "$*" ;;
esac
