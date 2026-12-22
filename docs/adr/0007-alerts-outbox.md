# ADR 0007: Alerts go through a database outbox; the API holds no VAPID key

## Status

Accepted, 2026-12-12. Updated by ADR 0020 (two notices about repairs).

## Context

Block 5 sends phone alerts (Web Push). Many places detect problems: the API (host, apps,
problems, logins) and the worker (web checks, expiry, trends). Sending a push needs the VAPID
private key. If the API held that key, anyone who broke the API could send fake alerts to the
phone. A push service that is slow or down (Apple) must not slow the API either. Values that
hover around a limit (RAM at 89 % and 91 %) must not produce an alert every 5 seconds.

## Decision

- **One door:** every producer calls `raiseAlert` (`@vigia/db`). It runs in one transaction and
  checks, in this order: rule off (`disabled`), notifications off (`notify-off`), maintenance
  (`maintenance`, never for security rules), silence (`silenced`), then writes the finished
  text to `alert_outbox` (`queued`). Failures raise `ALERT_STORE_FAILED`.
- **Outbox in the database:** the API and the worker only write rows. Only the worker has the
  VAPID private key and reads the outbox (`for update skip locked`) to send. Retries, give-ups
  and errors stay visible in the rows. The API only knows the public key.
- **Rules are level-based with a saved silence:** a producer calls `raiseAlert` on every pass
  while the condition lasts. The silence lives in `alert_state` (`last_sent_at`,
  `silenced_count`), so it survives restarts. The next notice after a silence says
  "and N more times".
- **Maintenance does not hide security:** logins to the panel, SSH, repeated failures and new
  Tailscale devices (section `security`) are always sent.
- **No secrets in the text:** the title is a colour dot plus "Vigía"; the body is written from
  fixed phrases (es/en) and may carry only an app, unit or user name. Never IPs, error
  messages or note texts. The link is a relative panel path.
- **Language:** the text is written once, in the language of the oldest saved subscription
  (Spanish when there is none).

## Consequences

- A compromised API cannot push to phones; at worst it can queue notices that the worker
  formats from the same phrases.
- Alerts are delayed by up to the worker poll (5 s), which is fine for this use.
- `@vigia/db` now depends on `@vigia/shared` (rules, phrases and types live in one place).
- With several phones in different languages they all get the same language; per-phone
  rendering would need one outbox row per phone and is left for later.
