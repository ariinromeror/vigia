#!/usr/bin/env bash
# Says whether the loaded firewall tables of the programs are exactly the ones in programs.nft.
# The same file is loaded into an empty network namespace and both listings are compared, so that
# even one rule removed by hand is noticed, and nothing has to be stored.
# Usage: firewall-check.sh
# Test hooks: VIGIA_NFT_FILE.
set -euo pipefail
export LC_ALL=C

rules="${VIGIA_NFT_FILE:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/programs.nft}"

missing() { echo "firewall: FIREWALL_RULES_MISSING: $1" >&2; exit 1; }

# Both tables, as nft prints them. It fails when one of them is not there.
# shellcheck disable=SC2016  # expanded by the shell that runs it
list='nft -s list table inet vigia_programs && nft -s list table bridge vigia_programs'

# shellcheck disable=SC2016  # $1 belongs to the shell inside the namespace
expected="$(unshare -n sh -c 'nft -f "$1" && '"$list" _ "$rules")" \
  || missing "cannot load $rules into an empty namespace to compare"
live="$(sh -c "$list")" || missing "a table is not loaded"
[[ -n "$expected" && "$live" == "$expected" ]] || missing "the loaded tables differ from $rules"
echo FIREWALL_OK
