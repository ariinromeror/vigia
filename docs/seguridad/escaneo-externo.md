# External scan

Status: **no result on record.** The author reports having run a scan from another network on or before 2026-12-15, but the output was not kept. Which commands were used, against which address and what they returned is unknown, so nothing is claimed from it. This page records what was planned and what has been checked instead.

## Why there is no result

A scan of the home address only means something when it starts outside the house. The plan was to put the laptop on a phone hotspot. On 2026-12-15 the phone's mobile plan did not allow sharing its connection, so no outside network was available. No scan was run in that session. The later one, reported by the author, left no output.

## What to run

From a network that is not the home one, after checking that the public address is no longer the home one (`curl -4`, and `curl -6` to see whether that network gives IPv6):

- `nmap -Pn -sS -p- -T4 --max-retries 2 <home-ipv4>` (all TCP ports)
- `nmap -Pn -sU --top-ports 100 <home-ipv4>` (top 100 UDP ports)
- The same two with `-6` against the server's IPv6, if it has one.

An open port on the home address belongs to the router, not to the server. It would be identified with `-sV`, explained and not counted as the server's.

Addresses will be masked in this page (only the last group shown).

## IPv6

Checked over SSH on 2026-12-15: the server has no public IPv6 address and no default IPv6 route, `curl -6` returns nothing and Tailscale's network check reports no IPv6. There is no IPv6 target to scan. The IPv6 firewall policy is still `drop`, accepting only `tailscale0` plus established traffic and basic ICMPv6.

## What was checked instead (from inside)

Read over SSH on 2026-12-15 (TCP ports read again on 2026-12-16, after job-ops was removed), not a substitute for the scan:

- Listening sockets: SSH and HTTPS only on the Tailscale address; Tailscale's own UDP port on all interfaces; the rest local.
- `ufw`: active, default deny incoming, only `tailscale0` allowed.
- From the laptop over Tailscale: ports 22 and 443 open; 80 and 5432 closed.

## What this does not tell us

- Whether the home address is shared with other customers by the provider (CGNAT) is undetermined. Ping gets no reply and the route goes silent after the router. If it is shared, a scan would reach the provider's equipment, not the house.
- Anything about the router's own exposed services, until a scan is run and its output kept.
- Rules read from inside show what the server is configured to do, not what the router lets through.

## To finish

Run the commands above from another network, save the output (`-oN <file>`), replace this page with the real table (IPv4 TCP, IPv4 UDP, IPv6) and update the first row of `modelo-amenazas.md`.
