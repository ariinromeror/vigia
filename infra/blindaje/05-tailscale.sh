#!/usr/bin/env bash
# Step 5: install Tailscale from the official repository. Does not connect it.
# Run: sudo bash ~/blindaje/05-tailscale.sh   Log: ~/blindaje/logs/05-tailscale.log
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$DIR/lib.sh"
require_root
log_to_user 05-tailscale

# shellcheck disable=SC1091
codename="$(. /etc/os-release && echo "${VERSION_CODENAME}")"
base="https://pkgs.tailscale.com/stable/ubuntu/${codename}"

echo "Adding the official Tailscale repository for ${codename}"
install -d -m 0755 /usr/share/keyrings
curl -fsSL "${base}.noarmor.gpg" -o /usr/share/keyrings/tailscale-archive-keyring.gpg
chmod 0644 /usr/share/keyrings/tailscale-archive-keyring.gpg
curl -fsSL "${base}.tailscale-keyring.list" -o /etc/apt/sources.list.d/tailscale.list

apt-get update -qq
apt-get install -y tailscale
systemctl enable --now tailscaled

echo "Installed: $(tailscale version | head -n1)"
echo "Next: sudo tailscale up --advertise-tags=tag:homelab --ssh=false"
