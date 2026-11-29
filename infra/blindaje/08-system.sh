#!/usr/bin/env bash
# Step 8: unattended upgrades, fail2ban, fewer services, network sysctl, radios (only if on cable).
# Run: sudo bash ~/blindaje/08-system.sh   Log: ~/blindaje/logs/08-system.log
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$DIR/lib.sh"
require_root
log_to_user 08-system

export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq unattended-upgrades fail2ban rfkill

# 1. Automatic updates, reboot at 04:30
cat > /etc/apt/apt.conf.d/52vigia-unattended <<'CONF'
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:30";
Unattended-Upgrade::Remove-Unused-Kernel-Packages "true";
Unattended-Upgrade::Remove-Unused-Dependencies "true";
CONF
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'CONF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
CONF

# 2. fail2ban for SSH
cat > /etc/fail2ban/jail.d/10-vigia.conf <<'CONF'
[sshd]
enabled = true
backend = systemd
maxretry = 5
bantime = 1h
CONF
systemctl enable --now fail2ban
systemctl restart fail2ban

# 3. Services approved by the owner
for u in multipathd.service multipathd.socket open-iscsi.service iscsid.service iscsid.socket apport.service apport-autoreport.path apport-forward.socket lxd-installer.socket; do
  if systemctl cat "$u" >/dev/null 2>&1; then systemctl disable --now "$u" || echo "could not disable $u"; fi
done

# 4. Network sysctl (ip_forward is left alone: Docker needs it)
cat > /etc/sysctl.d/90-vigia-net.conf <<'CONF'
net.ipv4.conf.all.rp_filter = 2
net.ipv4.conf.default.rp_filter = 2
net.ipv4.conf.all.accept_redirects = 0
net.ipv4.conf.default.accept_redirects = 0
net.ipv4.conf.all.secure_redirects = 0
net.ipv4.conf.default.secure_redirects = 0
net.ipv6.conf.all.accept_redirects = 0
net.ipv6.conf.default.accept_redirects = 0
net.ipv4.conf.all.send_redirects = 0
net.ipv4.conf.default.send_redirects = 0
net.ipv4.conf.all.accept_source_route = 0
net.ipv4.conf.default.accept_source_route = 0
net.ipv6.conf.all.accept_source_route = 0
net.ipv6.conf.default.accept_source_route = 0
net.ipv4.conf.all.log_martians = 1
net.ipv4.icmp_echo_ignore_broadcasts = 1
net.ipv4.icmp_ignore_bogus_error_responses = 1
net.ipv4.tcp_syncookies = 1
CONF
sysctl --system >/dev/null

# 5. Radios off, only if the default route already leaves by cable
dev="$(ip route show default | awk '{for(i=1;i<NF;i++) if($i=="dev"){print $(i+1); exit}}')"
if [[ "$dev" =~ ^(en|eth) ]]; then
  rfkill block wifi
  rfkill block bluetooth
  echo "radios blocked (route by $dev)"
else
  echo "SKIPPED radios: default route leaves by '${dev:-none}', not by cable"
fi

echo "08-system done"
