# ADR 0023: a firewall table of its own for installed programs

## Status

Accepted, 2026-12-29.

## Context

Installed programs are somebody else's code. They must never reach Vigia, the server, the router,
the house or Tailscale, and only the ones that ask for it may go out to the internet.

The usual place for such rules with Docker is the `DOCKER-USER` chain. It is not enough here:
Tailscale puts its own chain (`ts-forward`) first in `FORWARD`, and it accepts traffic towards
`tailscale0` before `DOCKER-USER` is ever read.

## Decision

- A table `inet vigia_programs`, loaded from one file (`infra/host/programs/programs.nft`), with
  base chains at priority `mangle`. They run before the chains of Docker, `ufw` and Tailscale. A
  drop there is final, while an accept there still has to pass the other firewalls.
- Docker usually has `br_netfilter` on. Then traffic between two containers of the same network
  also goes through the IPv4 `forward` chain, where it looks like any traffic towards the range,
  and a program could not reach its own database. A second table, `bridge vigia_programs`, sets
  one bit of the packet mark on what a `vg` bridge forwards by itself. Routed traffic never goes
  through that hook, and a container cannot set the mark of the host. The `forward` chain accepts
  marked traffic from a `vg` interface to a `vg` interface before any drop.
  A `fib` lookup was the other option, but the closed networks have no route on the host.
- What leaves a `vg` interface must carry an address of that network (a `fib` lookup, right after the
  rule above and before `established`). Found by the attack of 2026-12-31: a container able to send raw
  packets could use an address of the open range from a closed network and get packets out. Docker's own
  rules also stop it on an `--internal` network, but this table must not depend on them.
- One range for programs, `10.201.0.0/16`: `10.201.0.0/18` without internet, `10.201.64.0/18`
  with internet, `10.201.128.0/18` kept for the doors. Every network is a `/27` whose interface
  name starts with `vg`. What is in the range and has no rule is dropped.
- With internet means TCP 80, 443 and 5432 to public addresses, and DNS to `1.1.1.1` and
  `9.9.9.9`. Private, shared (CGNAT, so Tailscale too), link-local and multicast ranges are cut.
- Loading refuses a server that already routes `10.201.0.0/16`.
- `firewall-check.sh` loads the same file into an empty network namespace and compares both
  listings. Nothing is stored, and one rule removed by hand is noticed.
- A new file is loaded as a trial: unless it is confirmed, after 10 minutes a timer goes back to the
  confirmed rules, or removes both tables when there are none.
- A oneshot service loads it before Docker at every boot. It has no `ExecStop`. It loads the copy that
  `--confirm` keeps in `/usr/local/lib/vigia`; an update never replaces that copy.

## Consequences

- Packet mark bit `0x01000000` is taken (Tailscale uses `0x00ff0000`).
- The walls survive `ufw reload`, a Docker restart and a change of Docker's firewall backend,
  because nobody else writes in this table.
- **Not covered:** two containers of the same network see each other. Networks are per program,
  so that is a program talking to itself.
- **Not covered:** names that Docker asks for on behalf of a container. With an `--internal` network it
  does not pass them on. Without it, or on an open network without its own name servers, Docker asks from
  the server and this table never sees it. Whatever creates the networks must set both.
- The programs' networks have no IPv6. Creating one with IPv6 would need rules first.
- `vigia uninstall` removes the service and leaves the tables loaded until the next restart.
- Vigia's own containers are not in the range and nothing here changes for them.
