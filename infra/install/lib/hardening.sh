# shellcheck shell=bash
# Hardening advice. Only reads and warns: it never changes SSH, the firewall or anything else.
# Test hook: VIGIA_APT_CONF_DIR.

HARDENING_DOC="docs/install.md#hardening"

warn_ssh() {
  local cfg
  cfg="$(sshd -T 2>/dev/null)" || return 0
  grep -qi '^passwordauthentication yes' <<<"$cfg" && warn "SSH accepts passwords; use keys only. See $HARDENING_DOC"
  grep -qiE '^permitrootlogin (yes|without-password|prohibit-password)' <<<"$cfg" && warn "SSH allows root login; turn it off. See $HARDENING_DOC"
  return 0
}

warn_firewall() {
  if command -v ufw >/dev/null 2>&1; then
    ufw status 2>/dev/null | grep -qi '^Status: active' || warn "no active firewall (ufw is off). See $HARDENING_DOC"
  elif command -v nft >/dev/null 2>&1; then
    [[ -n "$(nft list ruleset 2>/dev/null)" ]] || warn "no firewall rules found. See $HARDENING_DOC"
  else
    warn "no firewall found (ufw or nftables). See $HARDENING_DOC"
  fi
  return 0
}

warn_auto_updates() {
  grep -qs 'Unattended-Upgrade "1"' "${VIGIA_APT_CONF_DIR:-/etc/apt/apt.conf.d}/20auto-upgrades" \
    || warn "automatic updates are off; turn on unattended-upgrades. See $HARDENING_DOC"
  return 0
}

warn_open_containers() {
  local name ports
  while IFS=$'\t' read -r name ports; do
    [[ "$ports" == *0.0.0.0:* || "$ports" == *'[::]:'* ]] || continue
    warn "container $name listens on every address ($ports); bind it to 127.0.0.1. See $HARDENING_DOC"
  done < <(docker ps --format '{{.Names}}\t{{.Ports}}' 2>/dev/null)
  return 0
}

run_hardening() {
  warn_ssh
  warn_firewall
  warn_auto_updates
  warn_open_containers
  return 0
}
