#!/usr/bin/env bash
# Starts a throwaway container that prints 10 similar errors, so you can see one
# problem with count 10 in the panel. It deletes itself after 2 minutes.
# Usage: sudo bash provoke-error.sh
set -euo pipefail

die() { echo "provoke-error: $1" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "run it as root (sudo bash provoke-error.sh)"
command -v docker >/dev/null || die "docker is not installed"

image="alpine:3.22@sha256:49340b346798875b5592e5d420241f2f9cfba5f47e62ebb1446a1b34734e898f"
name="vigia-provoke-$(date +%s)"
delay=30

# The container waits so the gatekeeper has time to start following it.
docker run -d --rm --name "$name" --network none --memory 16m "$image" sh -c "
  sleep $delay
  for i in 1 2 3 4 5 6 7 8 9 10; do
    echo \"ERROR payment failed for order \$i after \${i}00 ms\" >&2
    sleep 0.2
  done
  sleep 90
" >/dev/null || die "could not start the test container"

echo "provoke-error: container $name started (removes itself in 2 minutes)"
echo "provoke-error: first error at $(date -u -d "+$delay seconds" +%H:%M:%S) UTC"
