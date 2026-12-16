#!/usr/bin/env bats
# measure-usage.sh with a fake `docker stats`: two samples, one line per container ("name cpu% memory").

SCRIPT="$BATS_TEST_DIRNAME/../measure-usage.sh"

setup() {
  TMP="$(mktemp -d)"
  export STUB_SAMPLES_DIR="$TMP"
  export PATH="$BATS_TEST_DIRNAME/stubs:$PATH"
  printf '%s\n' 'vigia-api-1 10.00% 100MiB / 1GiB' 'vigia-db-1 20.00% 1GiB / 2GiB' \
    'vigia-test-app-1 1.00% 3MiB / 1GiB' 'other-app-1 50.00% 300MiB / 1GiB' >"$TMP/1"
  printf '%s\n' 'vigia-api-1 30.00% 200MiB / 1GiB' 'vigia-db-1 40.00% 1GiB / 2GiB' \
    'vigia-test-app-1 1.00% 3MiB / 1GiB' 'other-app-1 70.00% 310MiB / 1GiB' >"$TMP/2"
}

teardown() { rm -rf "$TMP"; }

row() { grep -E "^$1 " <<<"$output" | head -1; }

@test "average and peak memory per container" {
  run bash "$SCRIPT" 2 1
  [ "$status" -eq 0 ]
  [[ "$(row vigia-api-1)" =~ ^vigia-api-1[[:space:]]+150\.0[[:space:]]+200\.0 ]]
}

@test "average and peak CPU per container, in percent of one core" {
  run bash "$SCRIPT" 2 1
  [[ "$(row vigia-api-1)" =~ 150\.0[[:space:]]+200\.0[[:space:]]+20\.0[[:space:]]+30\.0$ ]]
}

@test "memory in GiB is converted to MiB" {
  run bash "$SCRIPT" 2 1
  [[ "$(row vigia-db-1)" =~ 1024\.0[[:space:]]+1024\.0 ]]
}

@test "stack total leaves out the leftover vigia-test-app and the other apps" {
  run bash "$SCRIPT" 2 1
  # api 150 + db 1024 MiB on average; CPU: (10+20)=30 then (30+40)=70 -> avg 50, peak 70.
  [[ "$(row 'TOTAL vigia stack')" =~ 1174\.0[[:space:]]+1224\.0[[:space:]]+50\.0[[:space:]]+70\.0$ ]]
  # other-app: 305 / 310 MiB, CPU avg 60, peak 70.
  [[ "$(row 'TOTAL others')" =~ 305\.0[[:space:]]+310\.0[[:space:]]+60\.0[[:space:]]+70\.0$ ]]
}

@test "stack CPU is also given in percent of the whole machine (divided by the cores)" {
  STUB_NPROC=2 run bash "$SCRIPT" 2 1
  # 50 / 2 = 25.0 average and 70 / 2 = 35.0 peak.
  [[ "$output" =~ TOTAL\ vigia\ stack\ \(%\ of\ machine,\ 2\ cores\)[[:space:]]+25\.0[[:space:]]+35\.0 ]]
}

@test "interval above the duration still takes one sample" {
  run bash "$SCRIPT" 5 30
  [ "$status" -eq 0 ]
  [ "$(cat "$TMP/.calls")" -eq 1 ]
}

@test "bad numbers fail with a named error" {
  run bash "$SCRIPT" abc 30
  [ "$status" -eq 1 ]
  [[ "$output" == *"measure-usage: duration and interval must be whole numbers"* ]]
}

@test "no containers running fails with a named error" {
  : >"$TMP/1"; rm "$TMP/2"
  run bash "$SCRIPT" 2 1
  [ "$status" -eq 1 ]
  [[ "$output" == *"measure-usage: docker stats returned no containers"* ]]
}

@test "the traffic simulator is the load, not part of the stack: it counts in no total" {
  printf '%s\n' 'vigia-traffic-sim-run-ab12 40.00% 25MiB / 1GiB' >>"$TMP/1"
  printf '%s\n' 'vigia-traffic-sim-run-ab12 40.00% 25MiB / 1GiB' >>"$TMP/2"
  run bash "$SCRIPT" 2 1
  [[ "$(row vigia-traffic-sim-run-ab12)" =~ 25\.0 ]]
  [[ "$(row 'TOTAL vigia stack')" =~ 1174\.0[[:space:]]+1224\.0[[:space:]]+50\.0[[:space:]]+70\.0$ ]]
  [[ "$(row 'TOTAL others')" =~ 305\.0[[:space:]]+310\.0[[:space:]]+60\.0[[:space:]]+70\.0$ ]]
}
