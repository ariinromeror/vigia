# shellcheck shell=bash
# Chooses how the panel gets its HTTPS name. Sets TLS_MODE and TLS_DOMAIN, and for
# Cloudflare also ACME_EMAIL and CF_API_TOKEN (never printed, never passed as arguments).
# Non-interactive: VIGIA_TLS_MODE, VIGIA_DOMAIN, ACME_EMAIL, CF_API_TOKEN.

ask_tls_mode() {
  local answer
  info "How will you open the panel?"
  info "  1) With the Tailscale name of this server (recommended)"
  info "  2) With your own domain, using Cloudflare"
  read -r -p "Choose 1 or 2 [1]: " answer || answer=""
  case "${answer:-1}" in
    1) TLS_MODE=tailscale ;;
    2) TLS_MODE=cloudflare ;;
    *) die INSTALL_TLS_INPUT "choose 1 or 2" ;;
  esac
}

ask_cloudflare() {
  TLS_DOMAIN="${VIGIA_DOMAIN:-}"
  [[ -n "$TLS_DOMAIN" ]] || read -r -p "Domain (for example panel.example.com): " TLS_DOMAIN || true
  ACME_EMAIL="${ACME_EMAIL:-}"
  [[ -n "$ACME_EMAIL" ]] || read -r -p "Email for Let's Encrypt notices: " ACME_EMAIL || true
  CF_API_TOKEN="${CF_API_TOKEN:-}"
  [[ -n "$CF_API_TOKEN" ]] || read -r -s -p "Cloudflare API token (hidden): " CF_API_TOKEN || true
  echo
  [[ -n "$TLS_DOMAIN" && -n "$ACME_EMAIL" && -n "$CF_API_TOKEN" ]] \
    || die INSTALL_TLS_INPUT "the domain, the email and the Cloudflare token are all required"
  export ACME_EMAIL CF_API_TOKEN
}

choose_tls() {
  TLS_MODE="${VIGIA_TLS_MODE:-}"
  [[ -n "$TLS_MODE" ]] || ask_tls_mode
  case "$TLS_MODE" in
    tailscale)
      check_ts_https
      TLS_DOMAIN="$(ts_cert_domain)" ;;
    cloudflare) ask_cloudflare ;;
    *) die INSTALL_TLS_INPUT "VIGIA_TLS_MODE must be tailscale or cloudflare" ;;
  esac
  info "Panel address: https://$TLS_DOMAIN"
}
