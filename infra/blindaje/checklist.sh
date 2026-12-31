#!/usr/bin/env bash
# Server checklist. Run: sudo bash ~/blindaje/checklist.sh [PREFIX]
# Prints PASS/FAIL per point; exit 1 if any FAIL. Log: ~/blindaje/logs/checklist.log
set -uo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$DIR/lib.sh"
require_root
log_to_user checklist

PREFIX="${1:-}"
want() { [[ -z "$PREFIX" || "$1" == "$PREFIX"* ]]; }

# --- group L: lid, screen, name ---
if want L1; then
  cfg="$(systemd-analyze cat-config systemd/logind.conf 2>/dev/null)"
  ok=1
  for k in HandleLidSwitch HandleLidSwitchExternalPower HandleLidSwitchDocked; do
    grep -Eq "^${k}=ignore" <<< "$cfg" || ok=0
  done
  if (( ok )); then pass L1 "lid switch ignored (3 keys)"; else fail L1 "lid switch not set to ignore"; fi
fi
if want L2; then
  v="$(cat /sys/module/kernel/parameters/consoleblank 2>/dev/null)"
  if [[ "$v" == "60" ]]; then pass L2 "screen blanks after 60s"; else fail L2 "consoleblank is '${v:-unset}', want 60"; fi
fi
if want L3; then
  h="$(hostname)"
  if [[ "$h" == "homelab" ]]; then pass L3 "hostname is homelab"; else fail L3 "hostname is '$h', want homelab"; fi
fi

# --- group T: Tailscale ---
ts_ip="$(tailscale ip -4 2>/dev/null | head -n1)"
if want T1; then
  if command -v tailscale >/dev/null && tailscale status >/dev/null 2>&1; then pass T1 "tailscale connected"
  else fail T1 "tailscale not installed or not connected"; fi
fi
if want T2; then
  if [[ "$ts_ip" =~ ^100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.[0-9]+\.[0-9]+$ ]]; then pass T2 "own address is inside 100.64.0.0/10"
  else fail T2 "no Tailscale address in 100.64.0.0/10"; fi
fi
if want T3; then
  if command -v tailscale >/dev/null \
    && tailscale serve status 2>&1 | grep -qi "no serve config" \
    && tailscale funnel status 2>&1 | grep -qi "no serve config"; then pass T3 "nothing published with serve or funnel"
  else fail T3 "serve or funnel has something published (or tailscale missing)"; fi
fi
if want T4; then
  if command -v tailscale >/dev/null && tailscale debug prefs 2>/dev/null | grep -Eq '"RunSSH": *false'; then pass T4 "Tailscale SSH is off"
  else fail T4 "Tailscale SSH is on (or tailscale missing)"; fi
fi

if want T7; then
  if command -v tailscale >/dev/null && out=$(tailscale lock status 2>&1) \
    && grep -q "Tailnet Lock is ENABLED" <<<"$out" && grep -q "(self)" <<<"$out"; then pass T7 "Tailnet Lock enabled and this node is a trusted signer"
  else fail T7 "Tailnet Lock not enabled (or this node is not trusted)"; fi
fi

# --- group S: SSH hardening (reads the effective config with sshd -T) ---
if [[ -z "$PREFIX" || "$PREFIX" == S* ]]; then
  load_local_env ADMIN_USER TS_IP
  sshd_cfg="$(sshd -T 2>/dev/null)"
  sv() { awk -v k="$1" '$1==k {print $2; exit}' <<< "$sshd_cfg"; }
  if want S1; then
    if [[ "$(sv passwordauthentication)" == "no" ]]; then pass S1 "password login off"; else fail S1 "passwordauthentication is not no"; fi
  fi
  if want S2; then
    if [[ "$(sv kbdinteractiveauthentication)" == "no" ]]; then pass S2 "keyboard-interactive login off"; else fail S2 "kbdinteractiveauthentication is not no"; fi
  fi
  if want S3; then
    if [[ "$(sv permitrootlogin)" == "no" ]]; then pass S3 "root login off"; else fail S3 "permitrootlogin is not no"; fi
  fi
  if want S4; then
    if [[ "$(sv allowusers)" == "$ADMIN_USER" && "$(grep -c '^allowusers ' <<< "$sshd_cfg")" == "1" ]]; then pass S4 "only the admin user may log in"
    else fail S4 "allowusers is not exactly the admin user"; fi
  fi
  if want S5; then
    if [[ "$(sv pubkeyauthentication)" == "yes" ]]; then pass S5 "key login on"; else fail S5 "pubkeyauthentication is not yes"; fi
  fi
  if want S6; then
    if [[ "$(sv x11forwarding)" == "no" && "$(sv allowagentforwarding)" == "no" && "$(sv allowtcpforwarding)" == "no" \
      && "$(sv maxauthtries)" == "3" && "$(sv logingracetime)" == "30" ]]; then pass S6 "forwarding off, 3 tries, 30 s grace"
    else fail S6 "forwarding, maxauthtries or logingracetime not as expected"; fi
  fi
  if want S7; then
    listen="$(ss -tlnH 2>/dev/null | awk '{print $4}' | grep -E ':22$' | sort -u)"
    # shellcheck disable=SC2153  # TS_IP comes from local.env
    if [[ "$listen" == "$TS_IP:22" ]]; then pass S7 "port 22 listens only on the Tailscale address"
    else fail S7 "port 22 listens on: ${listen:-nothing}"; fi
  fi
  if want S8; then
    if grep -rEqs '^[^#]*NOPASSWD' /etc/sudoers /etc/sudoers.d/; then fail S8 "NOPASSWD found in sudoers"
    else pass S8 "no NOPASSWD in sudoers"; fi
  fi
fi

# --- group Y: system (updates, fail2ban, services, AppArmor, network, radios) ---
if [[ -z "$PREFIX" || "$PREFIX" == Y* ]]; then
  if want Y1; then
    ad="$(apt-config dump 2>/dev/null)"
    if grep -q 'Unattended-Upgrade::Automatic-Reboot "true"' <<< "$ad" \
      && grep -q 'Unattended-Upgrade::Automatic-Reboot-Time "04:30"' <<< "$ad" \
      && grep -q 'APT::Periodic::Unattended-Upgrade "1"' <<< "$ad"; then pass Y1 "automatic updates on, reboot at 04:30"
    else fail Y1 "automatic updates or reboot time not as expected"; fi
  fi
  if want Y2; then
    if command -v fail2ban-client >/dev/null && fail2ban-client status sshd >/dev/null 2>&1; then pass Y2 "fail2ban sshd jail active"
    else fail Y2 "fail2ban sshd jail not active"; fi
  fi
  if want Y3; then
    bad=""
    for u in multipathd.service open-iscsi.service iscsid.service iscsid.socket apport.service lxd-installer.socket; do
      systemctl is-active --quiet "$u" && bad="$bad $u"
    done
    if [[ -z "$bad" ]]; then pass Y3 "approved services are off"; else fail Y3 "still active:$bad"; fi
  fi
  if want Y4; then
    if aa-status --enabled 2>/dev/null && [[ "$(aa-status --enforced 2>/dev/null)" -gt 0 ]]; then pass Y4 "AppArmor on, profiles in enforce mode"
    else fail Y4 "AppArmor off or no enforced profiles"; fi
  fi
  if want Y5; then
    ok=1
    while read -r k v; do
      [[ "$(sysctl -n "$k" 2>/dev/null)" == "$v" ]] || { ok=0; echo "  $k is not $v"; }
    done <<'KV'
net.ipv4.conf.all.rp_filter 2
net.ipv4.conf.all.accept_redirects 0
net.ipv4.conf.default.accept_redirects 0
net.ipv4.conf.all.secure_redirects 0
net.ipv4.conf.default.secure_redirects 0
net.ipv6.conf.all.accept_redirects 0
net.ipv6.conf.default.accept_redirects 0
net.ipv4.conf.all.send_redirects 0
net.ipv4.conf.all.accept_source_route 0
net.ipv6.conf.all.accept_source_route 0
net.ipv4.conf.all.log_martians 1
net.ipv4.icmp_echo_ignore_broadcasts 1
net.ipv4.icmp_ignore_bogus_error_responses 1
net.ipv4.tcp_syncookies 1
KV
    if grep -rEqs 'ip_forward *= *0' /etc/sysctl.d/90-vigia-net.conf; then ok=0; echo "  Vigia file sets ip_forward=0"; fi
    if (( ok )); then pass Y5 "network sysctl values set"; else fail Y5 "network sysctl values wrong"; fi
  fi
  if want Y6; then
    if command -v rfkill >/dev/null && ! rfkill list 2>/dev/null | grep -q 'Soft blocked: no' && rfkill list 2>/dev/null | grep -q 'Soft blocked: yes'; then pass Y6 "wifi and Bluetooth blocked"
    else fail Y6 "wifi or Bluetooth not blocked"; fi
  fi
  if want Y7; then
    dev="$(ip route show default 2>/dev/null | awk '{for(i=1;i<NF;i++) if($i=="dev"){print $(i+1); exit}}')"
    if [[ "$dev" =~ ^(en|eth) ]]; then pass Y7 "default route leaves by cable ($dev)"
    else fail Y7 "default route leaves by '${dev:-none}', not by cable"; fi
  fi
fi

# --- group D: Docker ---
if [[ -z "$PREFIX" || "$PREFIX" == D* ]]; then
  load_local_env ADMIN_USER TS_IP
  if want D1; then
    if docker version --format '{{.Server.Version}} {{.Client.Version}}' >/dev/null 2>&1; then pass D1 "docker server and client answer"
    else fail D1 "docker version does not answer (server or client missing)"; fi
  fi
  if want D2; then
    in_groups="$(id -nG "$ADMIN_USER" | tr ' ' '\n' | grep -xE 'docker|lxd' | xargs || true)"
    if [[ -n "$in_groups" ]]; then fail D2 "$ADMIN_USER is in the group: $in_groups (= root)"
    else pass D2 "admin user is not in the docker or lxd group"; fi
  fi
  if want D3; then
    dj=/etc/docker/daemon.json
    if [[ -r "$dj" ]] && python3 -c '
import json,sys
d=json.load(open(sys.argv[1]))
o=d.get("log-opts",{})
sys.exit(0 if d.get("ip")=="127.0.0.1" and o.get("max-size") and o.get("max-file") else 1)' "$dj"; then pass D3 "daemon.json: default bind 127.0.0.1 and log limits"
    else fail D3 "daemon.json missing ip=127.0.0.1 or log limits"; fi
  fi
  if want D4; then
    bad=""
    while read -r addr; do
      [[ -z "$addr" ]] && continue
      case "$addr" in
        127.*|\[::1\]:*|"$TS_IP":*|"$TS_IP"%*|\[fd7a:115c:a1e0:*) ;;
        *) bad="$bad $addr" ;;
      esac
    done < <(ss -tlnH | awk '{print $4}')
    if [[ -z "$bad" ]]; then pass D4 "no TCP port listens on all addresses"; else fail D4 "listening beyond local/Tailscale:$bad"; fi
  fi
  if want D5; then
    docker rm -f vigia-bindtest >/dev/null 2>&1 || true
    if docker run -d --rm --name vigia-bindtest -p 18080:80 nginx:alpine >/dev/null 2>&1; then
      sleep 2
      l="$(ss -tlnH | awk '{print $4}' | grep ':18080$' || true)"
      docker stop vigia-bindtest >/dev/null 2>&1 || true
      if [[ "$l" == "127.0.0.1:18080" ]]; then pass D5 "published port is bound to 127.0.0.1 only"
      else fail D5 "port 18080 listens on: ${l:-nothing}"; fi
    else fail D5 "could not start the test container"; fi
  fi
fi

# --- group F: firewall (ufw + DOCKER-USER) and house isolation ---
if [[ -z "$PREFIX" || "$PREFIX" == F* ]]; then
  load_local_env LAN_CIDR ROUTER_IP
  if want F1; then
    u="$(ufw status verbose 2>/dev/null)"
    if grep -q '^Status: active' <<< "$u" && grep -Eq '^Default: deny \(incoming\), allow \(outgoing\), deny \(routed\)' <<< "$u"; then
      pass F1 "ufw active: deny in, allow out, deny routed"
    else fail F1 "ufw not active or default policies wrong"; fi
  fi
  if want F2; then
    if ufw status 2>/dev/null | grep -Eq '^Anywhere on tailscale0[[:space:]]+ALLOW[[:space:]]+Anywhere'; then pass F2 "allow in on tailscale0"
    else fail F2 "no allow-in rule for tailscale0"; fi
  fi
  if want F3; then
    r="$(ufw status numbered 2>/dev/null | grep -E 'ALLOW OUT|DENY OUT' | sed -E 's/^\[ *[0-9]+\] *//')"
    a53t="$(grep -nE "^${ROUTER_IP//./\\.}( 53/tcp| 53)? +ALLOW OUT" <<< "$r" | head -1 | cut -d: -f1 || true)"
    a53u="$(grep -nE "^${ROUTER_IP//./\\.} 53/udp +ALLOW OUT" <<< "$r" | head -1 | cut -d: -f1 || true)"
    a67="$(grep -nE "^${ROUTER_IP//./\\.} 67/udp +ALLOW OUT" <<< "$r" | head -1 | cut -d: -f1 || true)"
    dl="$(grep -nE "^${LAN_CIDR//./\\.} +DENY OUT" <<< "$r" | head -1 | cut -d: -f1 || true)"
    d6="$(grep -nE '^fd00::/8 +DENY OUT' <<< "$r" | head -1 | cut -d: -f1 || true)"
    if [[ -n "$a53t$a53u" && -n "$a67" && -n "$dl" && -n "$d6" ]] \
       && (( ${a53u:-0} < dl && a67 < dl && dl < d6 )) && (( ${a53t:-${a53u}} < dl )); then
      pass F3 "router DNS/DHCP allowed out first, then LAN and fd00::/8 denied"
    else fail F3 "outbound rules missing or in the wrong order"; fi
  fi
  if want F4; then
    d="$(iptables -S DOCKER-USER 2>/dev/null)"
    if grep -q -- '-m conntrack --ctstate RELATED,ESTABLISHED -j ACCEPT' <<< "$d" \
       && grep -Eq -- "-d ${ROUTER_IP//./\\.}/32 -p udp .*--dport 53 -j ACCEPT" <<< "$d" \
       && grep -Eq -- "-d ${ROUTER_IP//./\\.}/32 -p tcp .*--dport 53 -j ACCEPT" <<< "$d" \
       && grep -Eq -- "-d ${LAN_CIDR//./\\.} -j DROP" <<< "$d" \
       && grep -Eq -- "-s ${LAN_CIDR//./\\.} -j DROP" <<< "$d"; then pass F4 "DOCKER-USER has the 5 house-isolation rules"
    else fail F4 "DOCKER-USER chain is missing rules"; fi
  fi
  if want F5; then
    if ping -c2 -W2 "$ROUTER_IP" >/dev/null 2>&1; then fail F5 "server still reaches a house device ($ROUTER_IP)"
    elif ping -c2 -W2 1.1.1.1 >/dev/null 2>&1 && getent hosts github.com >/dev/null 2>&1; then pass F5 "house device unreachable; internet and DNS work"
    else fail F5 "house blocked but internet or DNS broke"; fi
  fi
  if want F6; then
    if docker run --rm busybox ping -c2 -W2 "$ROUTER_IP" >/dev/null 2>&1; then fail F6 "a container still reaches a house device"
    elif docker run --rm busybox nslookup github.com >/dev/null 2>&1; then pass F6 "container: house unreachable; DNS works"
    else fail F6 "container: house blocked but DNS broke"; fi
  fi
fi

exit "$EXIT_CODE"
