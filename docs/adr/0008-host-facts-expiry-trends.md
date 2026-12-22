# ADR 0008: Host facts come from a root timer; expiry and trends run in the worker

## Status

Accepted, 2026-12-12. Updated in v2: the certificate is read through the panel's domain, not through `caddy:443`.

## Context

Block 5 needs data the gatekeeper cannot read from its read-only mounts: pending updates, the
reboot flag and the Tailscale device list. It also needs the certificate and domain expiry and
weekly trends per app. None of this should give any container new power over the host.

## Decision

- **Host facts by timer:** `vigia-host-facts.timer` (2 min after boot, then every 6 h) runs
  `vigia-host-facts` as root. It writes `/run/vigia/host-facts.json` atomically (`root:docker`,
  `0640`). The gatekeeper already mounts `/run/vigia` read-only and caches the file for 60 s
  (`readHostFacts`). A missing file gives `facts: null` and one `GK_HOST_FACTS_UNAVAILABLE` log.
  No new code runs with host power besides one small shell script.
- **Updates** are counted with `apt-get -s upgrade` (`Inst` lines; `-security` = security),
  because `apt-check` does not exist on this server.
- **New Tailscale devices:** the API compares the peer ids with `app_settings['tailscale.knownPeers']`.
  The first list is learned without alerting. Rule `tailscale-device` is a security rule, so
  maintenance never hides it.
- **Expiry in the worker:** a daily job (09:00) reads the certificate over TLS from `caddy:443`
  (SNI = `VIGIA_DOMAIN`) and the domain over RDAP. Results go to `app_settings['expiry']`; the
  traffic light reads them. No answer means `null`: no alert, no yellow light.
- **Trends in the worker:** a daily job (09:10) compares the last 7 full days with the 7 before,
  per app. It alerts only when the relative rise and a minimum absolute rise are both met, and
  only with at least 5 days of data in each week, to avoid noise on small numbers.

## Consequences

- Facts can be up to 6 h old; fine for updates and reboot flags, not for live state.
- The worker needs `VIGIA_DOMAIN` and outgoing access to `rdap.org` (already in the allowed list).
- Errors have names: `GK_HOST_FACTS_UNAVAILABLE`, `EXPIRY_CHECK_FAILED`, `TRENDS_FAILED`.
