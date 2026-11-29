#!/usr/bin/env bats

setup() {
  SCRIPT="$BATS_TEST_DIRNAME/../check-connection.sh"
  # shellcheck disable=SC1090
  source "$SCRIPT"
}

@test "classify_temp: below 80C is OK" { [ "$(classify_temp 79999)" = "OK" ]; }
@test "classify_temp: 80C is WARN" { [ "$(classify_temp 80000)" = "WARN" ]; }
@test "classify_temp: 90C is FAIL" { [ "$(classify_temp 90000)" = "FAIL" ]; }

@test "battery_health: 30000/50000 is 60" { [ "$(battery_health 30000 50000)" = "60" ]; }

@test "classify_battery: discharging at 15% is FAIL" { [ "$(classify_battery Discharging 15 90)" = "FAIL" ]; }
@test "classify_battery: discharging at 80% is WARN" { [ "$(classify_battery Discharging 80 90)" = "WARN" ]; }
@test "classify_battery: charging with health 55 is WARN" { [ "$(classify_battery Charging 80 55)" = "WARN" ]; }
@test "classify_battery: full with health 90 is OK" { [ "$(classify_battery Full 100 90)" = "OK" ]; }

@test "in_tailscale_range: 100.101.2.3 is inside" { in_tailscale_range 100.101.2.3; }
@test "in_tailscale_range: 192.168.1.10 is outside" { run in_tailscale_range 192.168.1.10; [ "$status" -eq 1 ]; }
@test "in_tailscale_range: 100.128.0.1 is outside" { run in_tailscale_range 100.128.0.1; [ "$status" -eq 1 ]; }

@test "check_key_loaded: key missing from agent says 'key not loaded'" {
  d="$(mktemp -d)"
  ssh-keygen -q -t ed25519 -N "" -f "$d/k"
  mkdir "$d/bin"
  printf '#!/bin/sh\necho "The agent has no identities."\nexit 1\n' > "$d/bin/ssh-add"
  chmod +x "$d/bin/ssh-add"
  PATH="$d/bin:$PATH" KEY_FILE="$d/k" run check_key_loaded
  [ "$status" -ne 0 ]
  [[ "$output" == *"key not loaded"* ]]
  rm -rf "$d"
}
