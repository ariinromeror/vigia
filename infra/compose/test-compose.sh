#!/usr/bin/env bash
# Checks the hardening rules of the Vigía compose file. Runs in CI (the Mint has no Docker).
# Usage: bash infra/compose/test-compose.sh
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
compose_file="$here/docker-compose.yml"
env_file="$here/.env.example"

die() { echo "test-compose: $1" >&2; exit 1; }

[[ -f "$compose_file" ]] || die "docker-compose.yml not found in $here"
[[ -f "$env_file" ]] || die ".env.example not found in $here"
command -v jq >/dev/null 2>&1 || die "jq is not installed"
docker compose version >/dev/null 2>&1 || die "docker compose is not installed"

config="$(docker compose -f "$compose_file" --env-file "$env_file" config --format json)" \
  || die "docker compose config failed"
# The card rules also cover the services behind a profile (backup, restore-db, traffic-sim).
all_services="$(docker compose -f "$compose_file" --env-file "$env_file" --profile '*' config --no-interpolate --format json)" \
  || die "docker compose config failed with every profile"

failures=0
# $1: rule name. $2: jq filter that prints the services breaking the rule (nothing = ok).
# $3: the config to read; without it, the services started by default.
check() {
  local bad
  bad="$(jq -r "$2" <<<"${3:-$config}" | tr '\n' ' ')"
  if [[ -n "${bad// /}" ]]; then
    echo "FAIL $1: $bad"
    failures=$((failures + 1))
  else
    echo "ok   $1"
  fi
}

# Every service except the one-shot migrate job lives long.
long_lived='.services | to_entries[] | select(.key != "migrate")'

check "expected services exist" \
  '["db","migrate","api","worker","gatekeeper","sample-app","caddy"] - (.services | keys) | .[]'
check "no service publishes ports" \
  '.services | to_entries[] | select(.value.ports != null) | .key'
check "every service has mem_limit" \
  '.services | to_entries[] | select(.value.mem_limit == null) | .key'
check "no service uses env_file" \
  '.services | to_entries[] | select(.value.env_file != null) | .key'
check "every service drops ALL capabilities" \
  '.services | to_entries[] | select((.value.cap_drop // []) | index("ALL") | not) | .key'
check "every service has a read-only root filesystem" \
  '.services | to_entries[] | select(.value.read_only != true) | .key'
check "long-lived services restart unless-stopped" \
  "$long_lived | select(.value.restart != \"unless-stopped\") | .key"
check "migrate never restarts" \
  '.services.migrate | select(.restart != "no") | "migrate"'
# Caddy is the exception: Linux ignores file capabilities under no-new-privileges (ADR 0002).
check "every service except caddy sets no-new-privileges" \
  '.services | to_entries[] | select(.key != "caddy")
   | select((.value.security_opt // []) | index("no-new-privileges:true") | not) | .key'
check "only caddy uses the host network" \
  '.services | to_entries[]
   | select((.key == "caddy") != (.value.network_mode == "host")) | .key'
check "caddy adds only NET_BIND_SERVICE" \
  '.services.caddy | select((.cap_add // []) != ["NET_BIND_SERVICE"]) | "caddy"'
check "caddy never sees the master key or the database password" \
  '.services.caddy.environment // {} | keys[]
   | select(. == "VIGIA_MASTER_KEY" or . == "POSTGRES_PASSWORD" or . == "DATABASE_URL")'
check "api never sees the Cloudflare token" \
  '.services.api.environment // {} | keys[] | select(. == "CF_API_TOKEN")'
check "api has the three gatekeeper variables" \
  '["VIGIA_GATEKEEPER_SECRET","VIGIA_GATEKEEPER_IP","VIGIA_GATEKEEPER_URL"] - (.services.api.environment // {} | keys) | .[]'
check "api never sees the VAPID private key" \
  '.services.api.environment // {} | keys[] | select(. == "VAPID_PRIVATE_KEY")'
check "worker has the VAPID and heartbeat variables" \
  '["VAPID_PUBLIC_KEY","VAPID_PRIVATE_KEY","VAPID_SUBJECT","VIGIA_HEARTBEAT_URL"] - (.services.worker.environment // {} | keys) | .[]'
check "worker has the master key (the AI jobs need it to open the stored keys)" \
  '["VIGIA_MASTER_KEY"] - (.services.worker.environment // {} | keys) | .[]'
check "worker limit is 128m" \
  '.services.worker | select((.mem_limit | tostring) != "134217728") | "worker"'
check "worker publishes no ports" \
  '.services.worker | select(has("ports")) | "worker"'
# The gatekeeper is the only service allowed near the Docker socket and the host views.
check "gatekeeper limit is 64m" \
  '.services.gatekeeper | select((.mem_limit | tostring) != "67108864") | "gatekeeper"'
check "gatekeeper mounts the docker socket" \
  '.services.gatekeeper | select(([.volumes[]? | select(.source == "/var/run/docker.sock")] | length) == 0) | "gatekeeper"'
check "gatekeeper mounts /proc, /sys and / read-only" \
  '.services.gatekeeper | [.volumes[]? | select(.read_only == true and (.source == "/proc" or .source == "/sys" or .source == "/"))]
   | select(length != 3) | "gatekeeper"'
check "gatekeeper mounts the journal relay directory read-only" \
  '.services.gatekeeper | select(([.volumes[]? | select(.source == "/run/vigia" and .target == "/host/vigia-run" and .read_only == true)] | length) != 1) | "gatekeeper"'
check "only the gatekeeper mounts the docker socket" \
  '.services | to_entries[] | select(.key != "gatekeeper")
   | select([.value.volumes[]? | select(.source == "/var/run/docker.sock")] | length > 0) | .key'
check "sample-app is labeled vigia.manageable=true" \
  '.services["sample-app"] | select(.labels["vigia.manageable"] != "true") | "sample-app"'

check "caddy reads the certificates folder read-only" \
  '.services.caddy | select(([.volumes[]? | select(.target == "/certs" and .read_only == true)] | length) != 1) | "caddy"'

check "every service has a card kind and group" \
  '.services | to_entries[]
   | select(.value.labels["vigia.kind"] == null or .value.labels["vigia.group"] == null) | .key' \
  "$all_services"
# $all is a jq variable, so the single quotes are on purpose.
# shellcheck disable=SC2016
check "the panel services are kind panel" \
  '. as $all | ["db","migrate","api","worker","gatekeeper","caddy","backup","restore-db"][]
   | select($all.services[.].labels["vigia.kind"] != "panel")' \
  "$all_services"

# The installer: one throwaway job per request, away from everything else (ADR 0024).
# Interpolated, so that sizes come out as bytes.
with_installer="$(docker compose -f "$compose_file" --env-file "$env_file" --profile installer config --format json)" \
  || die "docker compose config failed with the installer profile"
installer='.services.installer'
check "installer exists, behind its own profile" \
  'if .services.installer.profiles == ["installer"] then empty else "installer" end' "$all_services"
check "installer does not mount the docker socket" \
  "$installer | select([.volumes[]? | select(.source == \"/var/run/docker.sock\")] | length > 0) | \"installer\"" "$all_services"
check "installer is only on installer_net" \
  "$installer | select((.networks // {} | keys) != [\"installer_net\"] or .network_mode != null) | \"installer\"" "$all_services"
check "installer publishes no ports" \
  "$installer | select(has(\"ports\")) | \"installer\"" "$all_services"
check "installer drops ALL capabilities and adds none, without new privileges, read-only" \
  "$installer | select(.cap_drop != [\"ALL\"] or .cap_add != null or .read_only != true
     or ((.security_opt // []) | index(\"no-new-privileges:true\") | not)) | \"installer\"" "$all_services"
check "installer is limited to 128m, swap included, and 64 processes" \
  "$installer | select((.mem_limit | tostring) != \"134217728\" or (.memswap_limit | tostring) != \"134217728\"
     or .pids_limit != 64) | \"installer\"" "$with_installer"
check "installer never restarts and has no healthcheck" \
  "$installer | select(.restart != \"no\" or .healthcheck.disable != true) | \"installer\"" "$all_services"
check "installer gets only the three host facts" \
  "$installer | .environment // {} | keys
   | if . == [\"VIGIA_HOST_DISK\",\"VIGIA_HOST_FIREWALL\",\"VIGIA_HOST_FREE_GB\"] then empty else \"installer\" end" "$all_services"
check "installer reads /etc/vigia read-only and writes only its state" \
  "$installer | [.volumes[]? | [.source, .target, (.read_only // false)]] | sort
   | if . == [[\"/etc/vigia\",\"/etc/vigia\",true],[\"/var/lib/vigia/installer\",\"/state\",false]] then empty else \"installer\" end" "$all_services"
check "no other service mounts /etc/vigia" \
  '.services | to_entries[] | select(.key != "installer")
   | select([.value.volumes[]? | select(.source | tostring | test("^/etc(/vigia(/|$)|$)"))] | length > 0) | .key' \
  "$all_services"

if ((failures > 0)); then
  die "$failures rule(s) failed"
fi
echo "test-compose: all rules pass"
