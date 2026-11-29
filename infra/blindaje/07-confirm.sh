#!/usr/bin/env bash
# Step 7: cancel the automatic rollback once the new SSH settings are proven.
# Run: sudo bash ~/blindaje/07-confirm.sh   Log: ~/blindaje/logs/07-confirm.log
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$DIR/lib.sh"
require_root
log_to_user 07-confirm
systemctl stop vigia-rollback-07.timer
echo "rollback cancelled"
