#!/usr/bin/env bash
# Shows containers, memory/CPU use and listening ports of the Vigía stack.
# Usage: sudo bash status.sh
set -euo pipefail

dir=/opt/vigia

echo "== Containers =="
docker compose --project-directory "$dir" -f "$dir/docker-compose.yml" --env-file "$dir/.env" ps

echo
echo "== Memory and CPU =="
mapfile -t ids < <(docker ps --filter name=vigia- -q)
if ((${#ids[@]} == 0)); then
  echo "status: no vigia containers running"
else
  docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.CPUPerc}}' "${ids[@]}"
fi

echo
echo "== Listening ports =="
ss -tlnH
