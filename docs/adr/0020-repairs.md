# ADR 0020: Repairs, their states and the 7-day watch

Status: accepted (2026-12-21)

## Context

Block 6 lets Claude propose a repair for a problem and lets the owner approve it. A repair has to be followed from the
first request until we know it worked, and it has to be safe to ask twice or to approve from two screens. This step adds
only the data and the states; the report, the key, the routes and the buttons come in later steps.

## Decisions

- **Six states, eight moves, and no others.** `to-repair → in-progress`; `in-progress → waiting | watching`;
  `waiting → in-progress | watching | failed`; `watching → repaired | failed`. A repaired or failed repair never moves
  again. A failed repair is not reopened: a new one is started. The rule lives in one function (`canMove`) and the test
  walks all 36 pairs.
- **One active repair per problem.** A partial unique index (`repairs_one_active_uq`) refuses a second repair in
  `to-repair`, `in-progress`, `waiting` or `watching`. Asking twice returns the same repair.
- **A move is one `UPDATE … WHERE state = <the state we read>`.** If two requests race from the same state, one wins and
  the other gets `REPAIR_BAD_MOVE`. Every move writes a `repair.state` audit line.
- **Going to `watching` marks the problem `resolved`.** The fix has been applied; the watch decides if it held. The watch
  is 7 days counted from `applied_at`, not from when the worker started, so a worker that was off still closes it.
- **If it comes back, one notice, not two.** When an ingest batch reopens a problem whose repair is `watching`, the repair
  fails with `came-back` in that same batch and the notice is `repair-back` instead of `problem-new`. A failure that comes
  back quietly (a start-up line, a test) is seen by the worker every 5 minutes: `last_seen` later than `applied_at` plus a
  2-minute margin means failed. The margin keeps the fix settling from counting as a failure.
- **History is kept one year.** The nightly cleanup deletes repairs closed more than 365 days ago; their notes go with
  them. Active repairs have no `closed_at` and stay.
- **No new types in columns that `v1.0.0` already checks.** `TimelineKind` and `problems.status` do not change. The new
  data lives in two new tables (`repairs`, `repair_notes`), so going back to a version before this block leaves them unused.
- **Two new notices, both on by default and with no parameters:** `repair-back` (warning) and `repair-proposed` (info,
  used from step 7). When the problem has no app, the text says "una app" or "app" instead of "the server".

## Consequences

- The migration only adds tables, indexes and keys (`0015_repairs`). `upgrade-from-v1.test.ts` still proves that the
  `v1.0.0` rows are unchanged.
- A repair that stays in `waiting` for a long time is handled in step 7 (proposals expire after 24 hours and the repair
  goes back to `in-progress`).
- The audit screen has a new type, "Repairs", with ten events (six for repairs, four for the Repairer key).
