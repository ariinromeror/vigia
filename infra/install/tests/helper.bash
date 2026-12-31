# Shared setup: healthy fake server, stubs first on PATH, every path inside a temp dir.
INSTALL_DIR="$(cd "$BATS_TEST_DIRNAME/.." && pwd)"
LIB="$INSTALL_DIR/lib"

common_setup() {
  TMP="$(mktemp -d)"
  export STUB_LOG="$TMP/stub.log"
  : >"$STUB_LOG"
  export PATH="$BATS_TEST_DIRNAME/stubs:$PATH"
  export VIGIA_DIR="$TMP/opt-vigia"
  export VIGIA_STATE_DIR="$TMP/var-lib-vigia"
  export VIGIA_CONF_DIR="$TMP/etc-vigia"
  export VIGIA_EUID=0
  export VIGIA_OS_RELEASE="$TMP/os-release"
  export VIGIA_DOCKER_DIR="$TMP"
  export VIGIA_APT_CONF_DIR="$TMP/apt"
  mkdir -p "$VIGIA_DIR" "$VIGIA_STATE_DIR" "$VIGIA_APT_CONF_DIR"
  printf 'ID=ubuntu\nVERSION_ID="24.04"\n' >"$VIGIA_OS_RELEASE"
  printf 'APT::Periodic::Unattended-Upgrade "1";\n' >"$VIGIA_APT_CONF_DIR/20auto-upgrades"
}

common_teardown() { rm -rf "$TMP"; }

# Runs one library function in a fresh shell with the libraries loaded.
run_lib() {
  local libs="$1"; shift
  run bash -c 'for f in ui '"$libs"'; do source "'"$LIB"'/$f.sh"; done; "$@"' _ "$@"
}
