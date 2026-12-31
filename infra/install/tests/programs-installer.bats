#!/usr/bin/env bats
# The installer socket on the host: the wrapper, its units and the tool that asks.
load helper
HOST="$BATS_TEST_DIRNAME/../../host/programs"

setup() {
  common_setup
  export VIGIA_HOST_LIB_DIR="$TMP/lib-vigia"
  mkdir -p "$VIGIA_HOST_LIB_DIR" "$VIGIA_STATE_DIR/installer"
  local check
  for check in firewall-check disk; do
    printf '#!/usr/bin/env bash\necho "%s $*" >>"$STUB_LOG"\nexit "${STUB_%s_EXIT-0}"\n' \
      "$check" "$(tr 'a-z-' 'A-Z_' <<<"$check")" >"$VIGIA_HOST_LIB_DIR/$check.sh"
  done
}
teardown() { common_teardown; }

# ask_wrapper REQUEST: what the caller gets back (the journal goes to another file).
ask_wrapper() { run bash -c 'printf "%s" "$1" | bash "$2" 2>"$3"' _ "$1" "$HOST/installer-run.sh" "$TMP/journal"; }
fact() { grep -qx "VIGIA_HOST_$1" "$STUB_LOG.facts"; }

@test "the request reaches the container as it is and the answer comes back" {
  ask_wrapper '{"job":"close-public"}'
  [ "$status" -eq 0 ]
  [ "$output" = '{"ok":false,"error":"NOT_READY"}' ]
  [ "$(cat "$STUB_LOG.request")" = '{"job":"close-public"}' ]
  grep -q -- "--project-directory $VIGIA_DIR .* run --rm -T --name vigia-installer installer$" "$STUB_LOG"
  fact FIREWALL=ok && fact DISK=ok && fact FREE_GB=46
}

@test "a caller that sends nothing gets an answer and frees the socket" {
  local start=$SECONDS
  VIGIA_READ_TIMEOUT=1 run bash "$HOST/installer-run.sh" < <(exec 3>&-; sleep 8)
  [ $((SECONDS - start)) -lt 6 ]
  [[ "$output" == *'"ok":false'* ]]
  [ ! -s "$STUB_LOG.request" ]
}

@test "a request of 17 KB is refused" {
  ask_wrapper "$(head -c 17408 /dev/zero | tr '\0' a)"
  [ "$status" -eq 0 ]
  # One byte past the limit is all that is read: enough for the installer to say REQUEST_TOO_LARGE.
  [ "$(wc -c <"$STUB_LOG.request")" -eq 16385 ]
}

@test "a NUL byte cannot make a request shorter or valid" {
  run bash -c 'printf "{\"a\":1}\0\n\n" | bash "$1" 2>/dev/null' _ "$HOST/installer-run.sh"
  [ "$(wc -c <"$STUB_LOG.request")" -eq 10 ]
  [ "$(tr -cd '\001' <"$STUB_LOG.request" | wc -c)" -eq 1 ]
}

@test "the request never appears in the arguments of a command" {
  ask_wrapper '{"code":"482913","setting":"MARKER-zq81"}'
  grep -q MARKER-zq81 "$STUB_LOG.request"
  ! grep -qE 'MARKER-zq81|482913' "$STUB_LOG"
  ! grep -qE 'MARKER-zq81|482913' "$TMP/journal"
}

@test "a failed firewall check is passed on as missing" {
  STUB_FIREWALL_CHECK_EXIT=1 ask_wrapper '{}'
  fact FIREWALL=missing && fact DISK=ok
}

@test "a failed disk check is passed on as missing" {
  STUB_DISK_EXIT=1 ask_wrapper '{}'
  fact DISK=missing && fact FIREWALL=ok
  grep -qx "disk check" "$STUB_LOG"
}

@test "only the first line of the container goes to the caller" {
  STUB_INSTALLER_OUTPUT=$'first\nsecond\n' ask_wrapper '{}'
  [ "$output" = first ]
}

@test "a container that dies says UNEXPECTED" {
  STUB_INSTALLER_OUTPUT="" STUB_INSTALLER_EXIT=137 ask_wrapper '{}'
  [ "$status" -eq 0 ]
  [ "$output" = '{"ok":false,"error":"UNEXPECTED"}' ]
  STUB_INSTALLER_OUTPUT='{"ok":tr' ask_wrapper '{}'
  [ "$output" = '{"ok":false,"error":"UNEXPECTED"}' ]
}

@test "the caller is let go as soon as it has its answer, not when the container ends" {
  # systemd keeps its own copy of the connection for as long as the job lasts, and so does this
  # harness: closing it is not enough, the writing side has to be shut down.
  STUB_INSTALLER_WAIT_FOR="$TMP/closed" run python3 -c 'import socket,subprocess,sys
caller, service = socket.socketpair()
job = subprocess.Popen(["bash", sys.argv[1]], stdin=service, stdout=service, stderr=subprocess.DEVNULL)
caller.sendall(b"{}"); caller.shutdown(socket.SHUT_WR); caller.settimeout(8)
answer = b""
while chunk := caller.recv(4096): answer += chunk
open(sys.argv[2], "w").close()
job.wait()
print(answer.decode().strip())' "$HOST/installer-run.sh" "$TMP/closed"
  [ "$status" -eq 0 ]
  [[ "$output" == *NOT_READY* ]]
  [ -e "$STUB_LOG.released" ]
}

@test "a stopped container left behind does not block the next job" {
  ask_wrapper '{}'
  local removed ran
  removed="$(grep -n -m1 '^docker rm vigia-installer$' "$STUB_LOG" | cut -d: -f1)"
  ran="$(grep -n -m1 -- '--name vigia-installer installer' "$STUB_LOG" | cut -d: -f1)"
  [ "$removed" -lt "$ran" ]
}

@test "a job holds the lock of the code while its container runs" {
  STUB_LOCK_DIR="$VIGIA_STATE_DIR/installer" ask_wrapper '{}'
  [ "$(cat "$STUB_LOG.lock")" = held ]
}

@test "a job does not start while an enrolment has the lock" {
  exec 8<"$VIGIA_STATE_DIR/installer"
  flock 8
  VIGIA_LOCK_WAIT=0 ask_wrapper '{}'
  [ "$output" = '{"ok":false,"error":"UNEXPECTED"}' ]
  grep -q INSTALLER_LOCK_BUSY "$TMP/journal"
  [ ! -e "$STUB_LOG.request" ]
}

@test "the socket takes one caller at a time, only from root and the docker group" {
  local line
  for line in "ListenStream=/run/vigia/installer.sock" "Accept=yes" "SocketUser=root" "SocketGroup=docker" \
    "SocketMode=0660" "DirectoryMode=0755" "MaxConnections=1"; do
    grep -qx "$line" "$HOST/vigia-installer.socket" || { echo "missing $line"; return 1; }
  done
  for line in "ExecStart=/usr/bin/bash /usr/local/lib/vigia/installer-run.sh" "StandardInput=socket" \
    "StandardOutput=socket" "StandardError=journal" "User=root" "RuntimeMaxSec=30min" "NoNewPrivileges=yes" \
    "ProtectHome=yes" "ProtectSystem=strict" "MemoryMax=192M"; do
    grep -qx "$line" "$HOST/vigia-installer@.service" || { echo "missing $line"; return 1; }
  done
}

@test "ask sends its input to the socket and shows the answer" {
  python3 -c 'import socket,sys
s=socket.socket(socket.AF_UNIX); s.bind(sys.argv[1]); s.listen(1); c,_=s.accept()
data=b""
while chunk:=c.recv(4096): data+=chunk
c.sendall(b"got "+data+b"\n"); c.close()' "$TMP/sock" 3>&- &
  for _ in {1..50}; do [[ -S "$TMP/sock" ]] && break; sleep 0.1; done
  run python3 "$HOST/installer-ask.py" "$TMP/sock" <<<'hello'
  [ "$status" -eq 0 ]
  [ "$output" = "got hello" ]
}

@test "ask names a socket that is not there" {
  run python3 "$HOST/installer-ask.py" "$TMP/nothing" <<<'{}'
  [ "$status" -ne 0 ]
  [[ "$output" == *INSTALLER_SOCKET_UNREACHABLE* ]]
}
