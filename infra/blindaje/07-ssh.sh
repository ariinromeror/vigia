#!/usr/bin/env bash
# Step 7: harden SSH (key only, no root, only the admin user, only on the Tailscale address).
# Run: sudo bash ~/blindaje/07-ssh.sh   Log: ~/blindaje/logs/07-ssh.log
# Schedules an automatic rollback in 10 minutes; cancel it with 07-confirm.sh once tests pass.
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$DIR/lib.sh"
require_root
log_to_user 07-ssh
load_local_env ADMIN_USER TS_IP

CONF=/etc/ssh/sshd_config.d/10-vigia.conf
SOCK_DIR=/etc/systemd/system/ssh.socket.d
SOCK_CONF="$SOCK_DIR/10-vigia.conf"
SYSCTL=/etc/sysctl.d/60-vigia-nonlocal-bind.conf

if systemctl is-enabled ssh.socket >/dev/null 2>&1; then USE_SOCKET=1; UNIT=ssh.socket; else USE_SOCKET=0; UNIT=ssh; fi
echo "SSH is managed by: $UNIT"

cleanup_new() { rm -f "$CONF" "$SOCK_CONF" "$SYSCTL"; rmdir "$SOCK_DIR" 2>/dev/null || true; }

cat > "$CONF" <<CFG
# Managed by Vigia (step 7). Named 10- so it is read before 50-cloud-init.conf (first value wins).
ListenAddress $TS_IP
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
PubkeyAuthentication yes
AllowUsers $ADMIN_USER
X11Forwarding no
AllowAgentForwarding no
AllowTcpForwarding no
MaxAuthTries 3
LoginGraceTime 30
CFG

if (( USE_SOCKET )); then
  install -d -m 0755 "$SOCK_DIR"
  # The empty ListenStream= clears the default 0.0.0.0:22 and [::]:22; sshd then listens only where we say.
  cat > "$SOCK_CONF" <<CFG
[Socket]
ListenStream=
ListenStream=$TS_IP:22
FreeBind=yes
CFG
else
  echo "net.ipv4.ip_nonlocal_bind=1" > "$SYSCTL"
  sysctl -q -p "$SYSCTL"
fi

if ! sshd -t; then
  echo "sshd -t failed: removing the new files, nothing changed." >&2
  cleanup_new
  exit 1
fi

# Automatic rollback in 10 minutes (removes the new files and restarts SSH).
systemctl stop vigia-rollback-07.timer 2>/dev/null || true
systemd-run --on-active=10min --unit=vigia-rollback-07 /bin/sh -c \
  "rm -f $CONF $SOCK_CONF $SYSCTL; systemctl daemon-reload; systemctl restart ssh.socket ssh"
echo "Rollback scheduled in 10 minutes (vigia-rollback-07)."

systemctl daemon-reload
# Restart the service too: a running sshd keeps the old listening sockets until restarted.
# Open sessions survive (KillMode=process).
systemctl restart "$UNIT"
systemctl restart ssh
echo "SSH restarted. Test now from a NEW session; then run 07-confirm.sh within 10 minutes."
