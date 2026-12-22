# ADR 0021: The repairer key

Status: accepted (2026-12-21)

## Context

Claude, running on the owner's computer, reads reports and leaves notes and proposals. It needs a way to call the panel
that is not the owner's session: the session can approve and change settings, the key must not. This step adds only the
key and where to manage it; the door that uses it comes in the next step.

## Decisions

- **Format.** `vgr_` plus 32 random bytes in base64url: 47 characters. Only its SHA-256 (hex) is stored, plus the first 8
  characters (`vgr_AbCd`) so the owner can tell which key it is. The key is never stored, logged or audited.
- **SHA-256 without salt, on purpose.** The key has 256 random bits, so there is nothing to guess and no dictionary to
  protect against. A slow hash would only make every request slower.
- **One active key.** A partial unique index (`repairer_keys_one_active_uq`) allows one row with `revoked_at IS NULL`
  per server. Creating a key revokes the old one in the same transaction.
- **Creating needs the 6-digit code; revoking does not.** Creating gives power, so it asks for the code, with the same lock
  as the app actions (5 wrong codes in 10 minutes block it for 15). Revoking only removes power, like removing a device
  in block 4. The key is shown once, with `Cache-Control: no-store`, and the web drops it from memory when the dialog
  closes.
- **A revoked key stops at once.** Each request looks the hash up with `revoked_at IS NULL`; there is no cache.
- **A bad format never reaches the database.** `last_used_at` is written at most once a minute.
- **A separate door.** The key is only read under `/api/repairer/` (next step), never together with the session cookie.
- **Leak guard.** `.gitleaks.toml` has a rule for `vgr_` followed by 43 characters. The invented keys of the demo and the
  mockups (`vgr_demo…`, `vgr_AbCd…`) are allowed.

## Threat model

A1 to A13 are listed one line each in `docs/seguridad/modelo-amenazas.md`. In short: the key can read reports and write
notes and proposals, but it cannot approve, restart, or change settings. The real defence against a trap line in a log is
that the list of repairs is closed and the server only changes with the owner's code.

## Consequences

- Losing the key costs nothing but a new key. The owner revokes it in Settings and it is dead on the next request.
- The key cannot be recovered: only its hash exists.
