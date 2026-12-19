# ADR 0019: "While you were away" with one clock per person

Status: accepted (2026-12-19)

## Context

Coming back to the panel after a night, the first thing a person wants to know is whether something happened. The panel
has no way to know when someone left, and a periodic call from every open tab would keep sessions alive and hide idle
time.

## Decisions

- **One clock per person and server, not per device.** What was seen on the phone is already seen on the computer. The
  table `last_visits` has one row per server and user.
- **Activity is opening the panel, coming back to it (the tab or app becomes visible) or changing screen.** Leaving it
  open without touching it is not activity.
- **One hour or more without activity starts a new visit.** The gap runs from the last activity to the start of the new
  visit and does not grow while the visit lasts. The first time there is no gap and nothing is shown.
- **One SQL statement decides and saves** (`INSERT ... ON CONFLICT DO UPDATE`). Two tabs opening at once, or a clock
  that runs late, cannot disagree or move the visit back.
- **The visit call is a normal request.** It touches the session like any other, so the session limits do not change
  (password: 30 minutes idle and 12 hours; key: 90 days). There are no periodic calls.
- **What is counted:** crashes (apps and web checks), internet outages, new or reopened real problems and backups. Test
  apps, muted problems and startup problems are not counted. A crash the person caused (the last action on that app was
  "stop", or any action in the 2 minutes before) is not a crash.

## Consequences

- One small table is added; nothing is removed. Rolling back leaves the table unused.
- Repairs in the recap are left for a later block.
