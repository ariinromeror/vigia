#!/usr/bin/env bash
# Step 11: ufw re-applies /etc/ufw/sysctl.conf after sysctl.d and sets log_martians=0,
# which undoes step 8 (check Y5). Set it to 1 there too.
# Run: sudo bash ~/blindaje/11-ufw-sysctl.sh   Log: ~/blindaje/logs/11-ufw-sysctl.log
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$DIR/lib.sh"
require_root
log_to_user 11-ufw-sysctl
F=/etc/ufw/sysctl.conf
backup_file "$F"
sed -i -E 's#^(net/ipv4/conf/(all|default)/log_martians)=0#\1=1#' "$F"
grep -n log_martians "$F"
ufw reload >/dev/null
sysctl --system >/dev/null
sysctl net.ipv4.conf.all.log_martians net.ipv4.conf.default.log_martians
