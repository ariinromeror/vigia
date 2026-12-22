#!/usr/bin/env bash
# Installs the "reparar" skill for Claude Code on this computer. Safe to run again.
# It never touches the repairer key.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
program="$here/src/main.ts"
skill_dir="$HOME/.claude/skills/reparar"

[ -f "$program" ] || { echo "REPAIR_CLI_INSTALL_NO_PROGRAM: $program not found" >&2; exit 1; }

mkdir -p "$skill_dir" "$HOME/.config/vigia"
chmod 700 "$HOME/.config/vigia"
# '|' cannot be in a path we use, so it is a safe sed separator.
sed "s|{{PROGRAM}}|$program|g" "$here/skill/SKILL.md" > "$skill_dir/SKILL.md"
echo "Skill installed: $skill_dir/SKILL.md"
