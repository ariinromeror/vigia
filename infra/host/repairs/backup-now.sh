#!/usr/bin/env bash
# Starts the backup service now, or says one is already running. It reads nothing from the
# connection: the only thing a caller can ask is "now". Answers one JSON line.
set -u

case "$(systemctl is-active vigia-backup.service 2>/dev/null)" in
  active | activating | reloading) printf '{"result":"busy"}\n'; exit 0 ;;
esac
if systemctl start --no-block vigia-backup.service; then
  printf '{"result":"started"}\n'
else
  printf '{"result":"failed"}\n'
fi
