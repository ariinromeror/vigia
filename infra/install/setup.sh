#!/usr/bin/env bash
# Runs inside an unpacked release: checks the server, creates the secrets, prepares HTTPS
# and the backups, starts Vigia and prints the address and the one-time setup code.
# Called by install.sh: setup.sh --release TAG --image-tag TAG [--force]
# Test hooks: VIGIA_DIR, VIGIA_COMPOSE_SRC, VIGIA_HOST_SRC, VIGIA_BIN_DIR.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VIGIA_DIR="${VIGIA_DIR:-/opt/vigia}"
export VIGIA_DIR
for lib in ui compose preflight hardening tls secrets backup-key host-units start; do
  # shellcheck disable=SC1090
  source "$here/lib/$lib.sh"
done

release="" image_tag=""
while (($#)); do
  case "$1" in
    --release) release="${2:-}"; shift 2 ;;
    --image-tag) image_tag="${2:-}"; shift 2 ;;
    --force) export VIGIA_FORCE=1; shift ;;
    *) die INSTALL_USAGE "unknown option '$1'" ;;
  esac
done
[[ -n "$release" && -n "$image_tag" ]] || die INSTALL_USAGE "setup.sh needs --release and --image-tag (run install.sh instead)"

# In the bundle the folders sit next to setup.sh; in the repository they are siblings of infra/install.
pick_dir() { [[ -d "$here/$1" ]] && printf '%s\n' "$here/$1" || printf '%s\n' "$here/../$1"; }
compose_src="${VIGIA_COMPOSE_SRC:-$(pick_dir compose)}"
host_src="${VIGIA_HOST_SRC:-$(pick_dir host)}"

[[ ! -e "$VIGIA_DIR/.env" ]] || die INSTALL_ALREADY_INSTALLED "$VIGIA_DIR/.env exists; use 'vigia update' to upgrade"
run_preflight
choose_tls
write_env "$TLS_DOMAIN" "$(tailscale_ip)" "$TLS_MODE" "$image_tag" "$release"
run_hardening
install_stack_files "$compose_src" "$TLS_MODE"
create_backup_key "$VIGIA_DIR/.env" "$image_tag"
install_host_units "$host_src" "$TLS_MODE"
install_vigia_command "$here"
start_stack "$compose_src" "$image_tag"
issue_setup_code
backup_roles "$compose_src"
print_summary
