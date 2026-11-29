#!/usr/bin/env bash
# Step 9: official Docker (apt repo), nobody in the docker group, published ports bind to 127.0.0.1 by default.
# Run: sudo bash ~/blindaje/09-docker.sh   Log: ~/blindaje/logs/09-docker.log
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$DIR/lib.sh"
require_root
log_to_user 09-docker

export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl

# Official repository, as on docs.docker.com
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
# shellcheck disable=SC1091
codename="$(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")"
arch="$(dpkg --print-architecture)"
cat > /etc/apt/sources.list.d/docker.sources <<SRC
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $codename
Components: stable
Architectures: $arch
Signed-By: /etc/apt/keyrings/docker.asc
SRC
apt-get update -qq
apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Default bind 127.0.0.1 + log limits
install -d /etc/docker
backup_file /etc/docker/daemon.json
cat > /etc/docker/daemon.json <<'JSON'
{ "ip": "127.0.0.1", "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "3" } }
JSON
python3 -c 'import json;json.load(open("/etc/docker/daemon.json"))'
systemctl enable docker
systemctl restart docker

echo "09-docker done (nobody was added to the docker group)"
