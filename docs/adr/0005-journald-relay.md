# ADR 0005: Read-only journald relay through a systemd socket

## Status

Accepted, 2026-12-11.

## Context

The system errors that matter (failed units, OOM kills, SSH logins, disk errors) live only in
journald: `rsyslog` is off and there is no `/var/log/auth.log`. The gatekeeper image is Alpine
(no `journalctl`) and the journal format is binary, so reading the files by hand is fragile.
Giving the gatekeeper root, or mounting `/var/log/journal` and parsing it, widens its power.

## Decision

A systemd socket (`/run/vigia/journal.sock`, `Accept=yes`) starts one `journalctl --follow
--output=json` per connection, with filters (priority 0-3, sshd, and the two catalog IDs for
"Unit failed" and "OOM killed"). Zero code on the host.

- Socket is `root:docker 0660`: only a member of `docker` (the gatekeeper) can open it, so it
  grants no new power.
- The service runs with `DynamicUser=yes`, `SupplementaryGroups=systemd-journal`,
  `PrivateNetwork=yes`, `ProtectSystem=strict`, no capabilities and `MemoryMax=32M`.
- Each connection replays the last 10 minutes; events carry a key derived from the journal
  cursor, so replays are ignored by the API.
- The gatekeeper mounts `/run/vigia` read-only.

## Consequences

- If the socket is missing, the gatekeeper logs `GK_JOURNAL_UNAVAILABLE` and keeps working
  without journal events.
- Installed once with `infra/host/journal/install-journal.sh` (needs sudo).
- At most 2 simultaneous connections (`MaxConnections=2`).
