#!/usr/bin/env bash
# Step 12: Lynis "after" score.
# Run: sudo bash ~/blindaje/12-lynis-after.sh   (safe to repeat)
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$DIR/lib.sh"
require_root
log_to_user 12-lynis-after

echo "== Lynis audit (after) =="
lynis audit system --quick --no-colors || true
echo "--- Lynis summary ---"
grep -E '^hardening_index=' /var/log/lynis-report.dat || echo "hardening_index not found"
grep -E '^(warning|suggestion)\[\]=' /var/log/lynis-report.dat || true
echo "== Done =="
