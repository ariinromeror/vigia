# ADR 0009: The audit log is append-only, enforced by a database role and a trigger

## Status

Accepted, 2026-12-12.

## Context

From block 6 the panel can restart, stop and start apps, and it changes settings. Every such
action must leave a line that nobody can edit or erase later, not even a bug in the API or a
stolen session. Application code alone cannot promise that.

## Decision

- **Table `audit_log`:** one row per fact (a request and its result are two rows). `detail` only
  accepts a closed list of keys and texts are cut to 120 characters, so codes, passwords, notes
  and push endpoints never reach it. No IP is stored, only a device label.
- **Trigger `audit_log_append_only`:** `BEFORE UPDATE OR DELETE` (per row) and `BEFORE TRUNCATE`
  (per statement) raise `audit_log is append-only`. It protects the table from every user,
  including the owner `vigia` used by the worker.
- **Role `vigia_api`:** the `migrate` service creates it on each deploy (idempotent) from
  `VIGIA_API_DB_PASSWORD`, grants `SELECT, INSERT, UPDATE, DELETE` on all tables and sequence
  use, then revokes `UPDATE, DELETE, TRUNCATE` on `audit_log`. Repeating it on each deploy gives
  new tables their rights and never gives audit rights back. The API will use this role (step 3).
- **Fail closed:** without the password `migrate` fails with `DB_ROLE_SETUP_FAILED`, so the API
  never starts half configured. If the "requested" audit line cannot be written, the action is
  not run (`AUDIT_WRITE_FAILED`).
- The worker keeps the owner `vigia`, because pg-boss must create its own schema.

## Consequences

- Two independent layers: the role stops the API with `permission denied`, the trigger stops
  everyone else. Both are tested with PGlite.
- Deleting a server row would fail while it has audit lines; the panel has one server and never
  deletes it.
- There is no purge by age; the table grows by a few dozen rows a day.
- A superuser can still drop the trigger. That is outside this threat model.
