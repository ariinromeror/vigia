#!/usr/bin/env bash
# Builds a version on this computer, without publishing it, to rehearse it on a real server.
# Usage: rehearse.sh <out-dir>
# Leaves images.tar, vigia-bundle.tar.gz, SHA256SUMS and install.sh in <out-dir>. Nothing is pushed.
# Version: v0.0.0-dev.<sha7>, built from the last commit. How to use it: docs/DESPLIEGUE.md.
# Test hook: VIGIA_REPO_DIR.
set -euo pipefail

die() { printf '%s: %s\n' "$1" "$2" >&2; exit 1; }

REGISTRY=ghcr.io/ariinromeror
repo="${VIGIA_REPO_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)}"

[[ $# -eq 1 && -n "$1" && "$1" != -* ]] || die REHEARSE_USAGE "usage: rehearse.sh <out-dir>"
out="$1"

# The images must match a commit. Optional locks off: run with sudo, git would leave root's files in .git.
changes="$(GIT_OPTIONAL_LOCKS=0 git -C "$repo" status --porcelain --untracked-files=no)" \
  || die REHEARSE_NO_REPO "$repo is not a git repository this user can read"
[[ -z "$changes" ]] || die REHEARSE_DIRTY_TREE "there are changes that are not committed; commit them first"
sha="$(git -C "$repo" rev-parse HEAD)" || die REHEARSE_NO_REPO "$repo has no commits"
sha="${sha::7}"

# Build from a clean copy of the commit, like CI: a file git does not follow must not hide a forgotten `git add`.
src="$(mktemp -d)"
trap 'rm -rf "${src:?}"' EXIT
git -C "$repo" -c tar.umask=0022 archive HEAD | tar -xf - -C "$src" \
  || die REHEARSE_EXPORT_FAILED "could not copy the commit $sha to build from it"

built=()
# build_image NAME CONTEXT [DOCKERFILE]: the same Dockerfiles and platform as .github/workflows/ci.yml.
build_image() {
  local name="$1" context="$2" dockerfile="${3:-$2/Dockerfile}" ref="$REGISTRY/$1:$sha"
  echo "Building $name"
  docker build --platform linux/amd64 -f "$dockerfile" -t "$ref" "$context" \
    || die REHEARSE_BUILD_FAILED "could not build $name"
  built+=("$ref")
}

build_image vigia-api "$src" "$src/apps/api/Dockerfile"
build_image vigia-worker "$src" "$src/apps/worker/Dockerfile"
build_image vigia-gatekeeper "$src" "$src/apps/gatekeeper/Dockerfile"
build_image vigia-backup "$src" "$src/apps/backup/Dockerfile"
build_image vigia-sample "$src" "$src/apps/sample-app/Dockerfile"
build_image vigia-caddy "$src/infra/compose/caddy"
build_image vigia-installer "$src" "$src/apps/installer/Dockerfile"

mkdir -p "$out"
docker save -o "$out/images.tar" "${built[@]}" || die REHEARSE_SAVE_FAILED "could not save the images to $out/images.tar"
# docker writes it for its owner only, and here that is root. The images hold no secrets.
chmod 644 "$out/images.tar"
bash "$src/infra/install/make-bundle.sh" "$sha" "v0.0.0-dev.$sha" "$out"
echo "Rehearsal v0.0.0-dev.$sha is ready in $out"
