#!/usr/bin/env bash
# Says which images the installed version and the previous one use, as one JSON line:
#   {"refs":["repo:tag", ...],"complete":true|false}
# It only reads (compose files, .env, updates/previous/version) and never reads the connection.
# `complete` is false when anything could not be worked out: the caller then protects more, not less.
# Test hook: VIGIA_DIR.
set -u

dir="${VIGIA_DIR:-/opt/vigia}"
complete=true
refs=()

env_version() { { grep -m1 '^VIGIA_VERSION=' "$1" 2>/dev/null || true; } | cut -d= -f2-; }

# add_refs FILE VERSION: every `image:` line, with ${VIGIA_VERSION} filled in when the version is known.
add_refs() {
  local file="$1" version="$2" line ref
  if [[ ! -f "$file" ]]; then complete=false; return; fi
  while IFS= read -r line; do
    ref="${line#*image:}"
    ref="${ref//[\"\' ]/}"
    if [[ -n "$version" ]]; then ref="${ref//\$\{VIGIA_VERSION\}/$version}"; fi
    # Anything that is not a plain image name (a variable left over, a command) is dropped.
    if [[ "$ref" =~ ^[a-z0-9./:@_-]+$ ]]; then refs+=("$ref"); else complete=false; fi
  done < <(grep -E '^[[:space:]]*image:' "$file" || true)
}

add_refs "$dir/docker-compose.yml" "$(env_version "$dir/.env")"
if [[ -d "$dir/updates/previous" ]]; then
  previous_version=""
  if [[ -f "$dir/updates/previous/version" ]]; then
    previous_version="$(head -n1 "$dir/updates/previous/version")"
  else
    complete=false
  fi
  add_refs "$dir/updates/previous/docker-compose.yml" "$previous_version"
fi

# Without repeats, in the order they were found.
unique=()
for ref in "${refs[@]}"; do
  [[ " ${unique[*]-} " == *" $ref "* ]] || unique+=("$ref")
done
list=""
for ref in "${unique[@]}"; do list+="${list:+,}\"$ref\""; done
printf '{"refs":[%s],"complete":%s}\n' "$list" "$complete"
