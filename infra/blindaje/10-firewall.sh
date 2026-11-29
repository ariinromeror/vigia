#!/usr/bin/env bash
# Step 10: ufw firewall (in only by Tailscale) + house isolation (host and containers).
# Run: sudo bash ~/blindaje/10-firewall.sh   Log: ~/blindaje/logs/10-firewall.log
# Schedules an automatic rollback in 10 minutes; cancel it with 10-confirm.sh once tests pass.
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$DIR/lib.sh"
require_root
log_to_user 10-firewall
load_local_env LAN_CIDR ROUTER_IP

export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ufw iputils-ping

# Rollback first, before anything can lock us out.
systemctl stop vigia-rollback-10.timer 2>/dev/null || true
systemd-run --on-active=10min --unit=vigia-rollback-10 /bin/sh -c \
  "ufw disable; iptables -F DOCKER-USER" >/dev/null
echo "Rollback scheduled in 10 minutes (vigia-rollback-10)."

# Reset ufw (also restores default after.rules, so our block is written after this).
ufw --force reset >/dev/null

# DOCKER-USER block in after.rules (survives reboot and ufw reload). Rewritten each run.
AFTER=/etc/ufw/after.rules
backup_file "$AFTER"
sed -i '/^# BEGIN vigia-docker-user$/,/^# END vigia-docker-user$/d' "$AFTER"
cat >> "$AFTER" <<RULES
# BEGIN vigia-docker-user
*filter
:DOCKER-USER - [0:0]
-A DOCKER-USER -m conntrack --ctstate RELATED,ESTABLISHED -j ACCEPT
-A DOCKER-USER -d ${ROUTER_IP}/32 -p udp --dport 53 -j ACCEPT
-A DOCKER-USER -d ${ROUTER_IP}/32 -p tcp --dport 53 -j ACCEPT
-A DOCKER-USER -d ${LAN_CIDR} -j DROP
-A DOCKER-USER -s ${LAN_CIDR} -j DROP
COMMIT
# END vigia-docker-user
RULES

ufw default deny incoming
ufw default allow outgoing
ufw default deny routed
ufw allow in on tailscale0
ufw allow out to "$ROUTER_IP" port 53 proto tcp
ufw allow out to "$ROUTER_IP" port 53 proto udp
ufw allow out to "$ROUTER_IP" port 67 proto udp
ufw deny out to "$LAN_CIDR"
ufw deny out to fd00::/8

ufw --force enable
ufw status verbose
echo "10-firewall done. Test within 10 minutes, then run 10-confirm.sh"
