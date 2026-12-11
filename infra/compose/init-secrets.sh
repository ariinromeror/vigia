#!/usr/bin/env bash
# Creates /opt/vigia/.env with generated secrets and the values you type.
# Never overwrites an existing file. Values are never printed.
# Usage: sudo bash init-secrets.sh
set -euo pipefail
umask 077

die() { echo "init-secrets: $1" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "run it as root (sudo bash init-secrets.sh)"

dir=/opt/vigia
env_file=$dir/.env
[[ ! -e "$env_file" ]] || die "$env_file already exists; it is not overwritten"

install -d -m 700 -o root -g root "$dir"

command -v openssl >/dev/null 2>&1 || die "openssl is not installed"
command -v tailscale >/dev/null 2>&1 || die "tailscale is not installed"

ts_ip="$(tailscale ip -4 | head -n1)"
[[ -n "$ts_ip" ]] || die "tailscale has no IPv4 address yet"

read -rp "Domain (e.g. panel.example.com): " domain
read -rp "Email for Let's Encrypt: " email
read -rsp "Cloudflare API token (hidden): " cf_token
echo
[[ -n "$domain" ]] || die "the domain is empty"
[[ -n "$email" ]] || die "the email is empty"
[[ -n "$cf_token" ]] || die "the Cloudflare token is empty"

master_key="$(openssl rand -base64 32)"
db_password="$(openssl rand -hex 24)"
gatekeeper_secret="$(openssl rand -base64 32)"
docker_gid="$(getent group docker | cut -d: -f3)"
[[ -n "$docker_gid" ]] || die "the docker group does not exist; install Docker first"

tmp="$(mktemp "$dir/.env.XXXXXX")"
{
  printf 'VIGIA_VERSION=\n'
  printf 'VIGIA_DOMAIN=%s\n' "$domain"
  printf 'VIGIA_TS_IP=%s\n' "$ts_ip"
  printf 'VIGIA_MASTER_KEY=%s\n' "$master_key"
  printf 'POSTGRES_PASSWORD=%s\n' "$db_password"
  printf 'CF_API_TOKEN=%s\n' "$cf_token"
  printf 'ACME_EMAIL=%s\n' "$email"
  printf 'VIGIA_GATEKEEPER_SECRET=%s\n' "$gatekeeper_secret"
  printf 'VIGIA_DOCKER_GID=%s\n' "$docker_gid"
} >"$tmp"
chmod 600 "$tmp"
chown root:root "$tmp"
mv "$tmp" "$env_file"

echo "init-secrets: saved $env_file (values not shown)"
