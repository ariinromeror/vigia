#!/usr/bin/env bash
# Audits every running container: user, read-only root, dropped caps, no-new-privileges,
# memory and CPU limits, and no port published on 0.0.0.0.
# Exceptions live in audit-exceptions.txt (one per line, with a reason). Exits 1 on any failure.
# Usage (on the server): sudo bash audit-containers.sh
# report() never fails, so A && B || C is safe in this file.
# shellcheck disable=SC2015
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exceptions="$here/audit-exceptions.txt"
failures=0

die() { echo "audit-containers: $1" >&2; exit 2; }
command -v docker >/dev/null 2>&1 || die "docker is not installed"
command -v jq >/dev/null 2>&1 || die "jq is not installed"

# $1 container, $2 check name. True when audit-exceptions.txt allows it.
is_excepted() {
  [[ -f "$exceptions" ]] && grep -Eq "^$1[[:space:]]+$2[[:space:]]" "$exceptions"
}

# $1 container, $2 check, $3 "ok" or a problem text.
report() {
  if [[ "$3" == ok ]]; then
    printf 'ok    %-22s %s\n' "$1" "$2"
  elif is_excepted "$1" "$2"; then
    printf 'EXC   %-22s %s (%s)\n' "$1" "$2" "$3"
  else
    printf 'FAIL  %-22s %s (%s)\n' "$1" "$2" "$3"
    failures=$((failures + 1))
  fi
}

audit_one() {
  local name="$1" info
  info="$(docker inspect "$name")"
  field() { jq -r "$1" <<<"$info"; }

  local user; user="$(field '.[0].Config.User // ""')"
  case "$user" in ''|0|root|0:*|root:*) report "$name" user "runs as root";; *) report "$name" user ok;; esac

  [[ "$(field '.[0].HostConfig.ReadonlyRootfs')" == true ]] && report "$name" readonly ok || report "$name" readonly "root filesystem is writable"
  [[ "$(field '.[0].HostConfig.CapDrop // [] | index("ALL") != null')" == true ]] && report "$name" capdrop ok || report "$name" capdrop "capabilities not dropped"
  [[ "$(field '.[0].HostConfig.SecurityOpt // [] | index("no-new-privileges:true") != null or index("no-new-privileges") != null')" == true ]] && report "$name" nosecopt ok || report "$name" nosecopt "no-new-privileges missing"
  [[ "$(field '.[0].HostConfig.Memory')" != 0 ]] && report "$name" memory ok || report "$name" memory "no memory limit"
  [[ "$(field '.[0].HostConfig.NanoCpus')" != 0 ]] && report "$name" cpus ok || report "$name" cpus "no CPU limit"

  local bad; bad="$(field '[.[0].HostConfig.PortBindings // {} | to_entries[] | .value[]? | select(.HostIp == "" or .HostIp == "0.0.0.0" or .HostIp == "::") | .HostPort] | join(",")')"
  [[ -z "$bad" ]] && report "$name" ports ok || report "$name" ports "published on all interfaces: $bad"
}

mapfile -t names < <(docker ps --format '{{.Names}}')
[[ ${#names[@]} -gt 0 ]] || die "no running containers"
for n in "${names[@]}"; do audit_one "$n"; done

echo
if [[ $failures -gt 0 ]]; then echo "audit-containers: $failures failure(s)"; exit 1; fi
echo "audit-containers: all containers pass"
