#!/usr/bin/env bash
# Step 10: cancel the automatic rollback once the firewall is proven.
# Run: sudo bash ~/blindaje/10-confirm.sh   Log: ~/blindaje/logs/10-confirm.log
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$DIR/lib.sh"
require_root
log_to_user 10-confirm
systemctl stop vigia-rollback-10.timer
echo "rollback cancelled"
