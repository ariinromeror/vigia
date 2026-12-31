#!/usr/bin/env bash
# Keeps Docker up to date inside the same major version, and goes back if the containers
# do not come back. Runs every night as root (vigia-docker-update.timer).
# Errors go to stderr with the journal prefix <3>, so Vigia opens a problem.
# Test hooks: VIGIA_EUID, VIGIA_WAIT_S, VIGIA_RUN_DIR.
set -euo pipefail
export LC_ALL=C DEBIAN_FRONTEND=noninteractive NEEDRESTART_SUSPEND=1

PACKAGES=(docker-ce docker-ce-cli docker-ce-rootless-extras containerd.io docker-buildx-plugin docker-compose-plugin)
# Error-Mode: by itself apt-get calls it a success when it could not reach a repository.
APT=(apt-get -o DPkg::Lock::Timeout=300 -o Dpkg::Options::=--force-confold -o APT::Update::Error-Mode=any)
busy_wait="${VIGIA_WAIT_S:-1200}"    # for the backup or a job to finish
health_wait="${VIGIA_WAIT_S:-180}"   # for the containers to come back
run_dir="${VIGIA_RUN_DIR:-/run}"

say() { echo "$1"; }
alert() { echo "<3>$1" >&2; }
fail() { alert "$1"; exit 1; }

# "name restart-policy status health" for every container Docker lists as up.
containers() {
  local ids
  ids="$(docker ps -q)" || return 1
  [[ -n "$ids" ]] || return 0
  # shellcheck disable=SC2086  # one argument per id
  docker inspect -f '{{.Name}} {{.HostConfig.RestartPolicy.Name}} {{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' $ids \
    | sed 's|^/||'
}

# Says why this is a bad moment, or nothing.
busy_reason() {
  local state list jobs
  [[ ! -e "$run_dir/systemd/shutdown/scheduled" ]] || { echo "a reboot is scheduled"; return; }
  state="$(systemctl is-active vigia-backup.service || true)"
  [[ "$state" != active && "$state" != activating ]] || { echo "the backup is running"; return; }
  list="$(containers)" || { echo "docker does not answer"; return; }
  jobs="$(awk '$2 == "no" || $2 == "" {print $1}' <<<"$list" | xargs)"
  [[ -z "$jobs" ]] || echo "job in progress: $jobs"
}

wait_until_free() {
  local reason deadline=$((SECONDS + busy_wait))
  while reason="$(busy_reason)"; [[ -n "$reason" ]]; do
    ((SECONDS < deadline)) || fail "DOCKER_UPDATE_BUSY $reason; nothing was changed"
    sleep 10
  done
}

# Names from $1 that are not running and healthy (or without a health check) right now.
not_back() {
  local now
  now="$(containers 2>/dev/null)" || now=""
  awk -v want="$1" '$3 == "running" && $4 != "unhealthy" && $4 != "starting" {ok[$1] = 1}
    END { n = split(want, w, " "); for (i = 1; i <= n; i++) { if (!(w[i] in ok)) print w[i] } }' <<<"$now" | sort | xargs
}

# Waits for the containers in $1; prints the ones still missing when the time is up.
wait_for() {
  local missing deadline=$((SECONDS + health_wait))
  while missing="$(not_back "$1")"; [[ -n "$missing" ]] && ((SECONDS < deadline)); do sleep 5; done
  echo "$missing"
}

installed_version() {
  local line
  line="$(dpkg-query -W -f '${db:Status-Status} ${Version}' "$1" 2>/dev/null)" || return 0
  [[ "$line" != "installed "* ]] || echo "${line#installed }"
}

candidate_version() { apt-cache policy "$1" | awk '$1 == "Candidate:" {print $2}'; }

major() { local v="${1#*:}"; echo "${v%%.*}"; }

[[ "${VIGIA_EUID:-$EUID}" -eq 0 ]] || fail "DOCKER_UPDATE_NOT_ROOT run it as root"
"${APT[@]}" update -qq || fail "DOCKER_UPDATE_APT_FAILED apt-get update failed; nothing was changed"

new=() old=() changes=() big=()
for pkg in "${PACKAGES[@]}"; do
  have="$(installed_version "$pkg")"
  [[ -n "$have" ]] || continue
  want="$(candidate_version "$pkg")"
  [[ -n "$want" && "$want" != "(none)" && "$want" != "$have" ]] || continue
  new+=("$pkg=$want") old+=("$pkg=$have") changes+=("$pkg $have -> $want")
  # Compose too: the backup, the updates and the installer run through it, and no container would notice.
  if [[ "$pkg" =~ ^(docker-ce|containerd\.io|docker-compose-plugin)$ ]] && [[ "$(major "$have")" != "$(major "$want")" ]]; then
    big+=("$pkg $have -> $want")
  fi
done
((${#new[@]})) || { say "DOCKER_UPDATE_NONE Docker is up to date"; exit 0; }
((${#big[@]} == 0)) || { alert "DOCKER_UPDATE_MAJOR ${big[*]}; left for the owner"; exit 0; }

# Only now: with nothing to install there is nothing to stop, and nothing to warn about.
wait_until_free
# One that was already unhealthy cannot be asked to come back healthy.
before="$(containers | awk '$3 == "running" && $4 != "unhealthy" {print $1}' | xargs)"
say "DOCKER_UPDATE_START versions: ${old[*]}; containers: $before"

missing="apt-get failed"
if "${APT[@]}" install -y --only-upgrade "${new[@]}"; then missing="$(wait_for "$before")"; fi
[[ -n "$missing" ]] || { say "DOCKER_UPDATE_DONE ${changes[*]}"; exit 0; }

alert "DOCKER_UPDATE_ROLLED_BACK not back after the update: $missing; returning to ${old[*]}"
"${APT[@]}" install -y --allow-downgrades "${old[@]}" \
  || fail "DOCKER_UPDATE_ROLLBACK_FAILED apt-get could not install ${old[*]}"
missing="$(wait_for "$before")"
[[ -z "$missing" ]] || alert "DOCKER_UPDATE_ROLLBACK_FAILED still not back on the old version: $missing"
exit 1
