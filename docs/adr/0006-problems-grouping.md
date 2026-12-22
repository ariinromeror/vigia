# ADR 0006: Group errors into problems in the API, on arrival

## Status

Accepted, 2026-12-12. Updated by ADR 0017 (noise rules) and ADR 0020 (a problem that comes back after a repair).

## Context

Errors reach Vigía as raw events (container logs and journald). One failing thing can
produce thousands of lines that differ only in numbers, IPs or ids (`chronyd` alone gave
2772 lines in 7 days). The panel must show one problem per cause, and show it in under 5 s.
The spec (§7.3) said the worker would do the grouping.

## Decision

The API groups when events arrive (`POST /api/internal/ingest/events`), inside one
transaction, and there is a single writer of `problems`.

- **Fingerprint:** sha256 of `source`, `kind` and a key. The key is the process (OOM kill),
  the unit (failed service), a fixed value (failed SSH logins) or the normalized first line
  of the message. Normalization masks uuids, times, IPs, url queries, ids, hex and numbers.
  A Python traceback uses its last line.
- **No duplicates:** each event has a `key` (sha256); `(server_id, event_key)` is unique, so
  replays after a reconnect add nothing to the count.
- **Resolved problems:** a new event reopens a resolved problem only if its `at` is after
  `resolved_at`. An older event adds to the count and leaves it resolved. `ignored` stays
  ignored but keeps counting.
- **Timeline:** `problem-new` and `problem-reopened` are written in the same transaction.
  A successful SSH login is not a problem: it goes only to the timeline.
- **Future times** (more than 60 s ahead) are clamped to the server's `now`.
- **Live:** a change hub tells the web (`problems-changed`, `timeline-changed`), coalescing
  notices for 500 ms per socket.

## Consequences

- No queue or cross-process notice is needed, so the 5 s goal is easy to meet.
- The worker keeps only periodic jobs (web outages, cleanup). Blocks 5 and 7 read
  `timeline_events` and `problems`.
- Duplicate protection is a `select` of known keys before the insert (`problem_id` is
  required, so raw rows cannot be inserted first). Two batches with the same key at the same
  moment could double count; with a single gatekeeper this does not happen.
- The API process does the grouping work. Batches are capped at 100 events and 512 KB.
