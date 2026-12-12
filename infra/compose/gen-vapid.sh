#!/usr/bin/env bash
# Adds VAPID keys (Web Push) to the .env file once. The private key is never printed.
# Usage: bash gen-vapid.sh /opt/vigia/.env ghcr.io/ariinromeror/vigia-worker:<tag>
set -euo pipefail
umask 077

die() { echo "gen-vapid: $1" >&2; exit 1; }

(($# == 2)) || die "usage: gen-vapid.sh <path-to-.env> <image-ref>"
env_file="$1"
image="$2"
[[ -f "$env_file" ]] || die "$env_file not found"

if grep -q '^VAPID_PUBLIC_KEY=.' "$env_file"; then
  echo "already set"
  exit 0
fi

domain="$(grep -m1 '^VIGIA_DOMAIN=' "$env_file" | cut -d= -f2-)"
[[ -n "$domain" ]] || die "VIGIA_DOMAIN is empty in $env_file"
command -v docker >/dev/null 2>&1 || die "docker is not installed"

# The runtime image has no npm or npx: call the bundled web-push module with node.
keys="$(docker run --rm --entrypoint node -w /app/apps/worker "$image" \
  -e 'const k=require("web-push").generateVAPIDKeys();console.log(k.publicKey+" "+k.privateKey)')" \
  || die "could not generate the keys with image $image"
public_key="${keys%% *}"
private_key="${keys##* }"
[[ "$public_key" =~ ^[A-Za-z0-9_-]+$ && "$private_key" =~ ^[A-Za-z0-9_-]+$ ]] \
  || die "the generated keys have an unexpected format"

# Drop empty placeholders so the names appear once, then append the real values.
tmp="$(mktemp "$env_file.XXXXXX")"
grep -v '^VAPID_\(PUBLIC_KEY\|PRIVATE_KEY\|SUBJECT\)=' "$env_file" >"$tmp" || true
{
  printf 'VAPID_PUBLIC_KEY=%s\n' "$public_key"
  printf 'VAPID_PRIVATE_KEY=%s\n' "$private_key"
  printf 'VAPID_SUBJECT=mailto:alertas@%s\n' "$domain"
} >>"$tmp"
chmod --reference="$env_file" "$tmp"
mv "$tmp" "$env_file"
echo "VAPID keys added to $env_file"
