# Server checklist

Run on the server: `sudo bash ~/blindaje/checklist.sh [PREFIX]`. Output: `PASS id text` or `FAIL id text`.

| Id | What | Command | Expected |
|---|---|---|---|
| L1 | Closing the lid does not suspend | `systemd-analyze cat-config systemd/logind.conf` | `HandleLidSwitch`, `HandleLidSwitchExternalPower`, `HandleLidSwitchDocked` = `ignore` |
| L2 | Screen turns off after 60 s | `cat /sys/module/kernel/parameters/consoleblank` | `60` |
| L3 | Server name | `hostname` | `homelab` |
| A1 | MANUAL: Google has passkey, authenticator app and paper backup codes; SMS removed as second step; devices reviewed | `https://myaccount.google.com/signinoptions/two-step-verification` | No phone number listed as second step. Done 2026-11-29 |
| A2 | MANUAL: GitHub has authenticator app and GitHub Mobile, SMS not set, recovery codes on paper | `https://github.com/settings/security` | SMS shows "Add". Done 2026-11-29 |
| A3 | MANUAL: Cloudflare two-factor active (authenticator app + email), no SMS, backup codes on paper | Cloudflare dashboard, Authentication page | Two-Factor Authentication: Active. Done 2026-11-29 |
| A4 | MANUAL: Groq has no second step of its own; login is through GitHub (A2) | Groq console, sign-in page | Only "Continue with GitHub" is used. Done 2026-11-29 |
| A5 | MANUAL: Tailscale account created by signing in with GitHub (A2), no password | Tailscale admin console | Tailnet name ends in `.github`. Done 2026-11-29 |
| A6 | MANUAL: GitHub keeps the email private and blocks pushes that expose it; repo has secret scanning, push protection, Dependabot alerts and a protected `main` | `gh api repos/{owner}/vigia/branches/main/protection` | Force pushes and deletions disallowed. Done 2026-11-29 |
| T1 | Tailscale installed and connected | `tailscale status` | Exit 0 |
| T2 | Own Tailscale address | `tailscale ip -4` | Inside `100.64.0.0/10` |
| T3 | Nothing published with serve or funnel | `tailscale serve status`, `tailscale funnel status` | Both say "No serve config" |
| T4 | Tailscale SSH is off (plain OpenSSH is used) | `tailscale debug prefs` | `"RunSSH": false` |
| T5 | MANUAL: access rules pasted in the Tailscale console (Access controls) and its tests pass | `infra/tailscale/policy.hujson` | Console saves without errors. Confirmed by Arin 2026-11-29 |
| T6 | MANUAL: key expiry on for Mint and iPhone; server tagged `tag:homelab` (no expiry) | Tailscale console, Machines | Server shows tag; others show expiry date (confirmed 2026-11-29, console screenshot: homelab "Expiry disabled" + tag, Mint and iPhone without that badge) |
| T7 | Tailnet Lock enabled; this node is a trusted signer (Mint and server are the trusted signers) | `tailscale lock status` | "Tailnet Lock is ENABLED" and a key marked `(self)` |
| S1 | SSH password login off | `sshd -T` | `passwordauthentication no` |
| S2 | SSH keyboard-interactive login off | `sshd -T` | `kbdinteractiveauthentication no` |
| S3 | SSH root login off | `sshd -T` | `permitrootlogin no` |
| S4 | Only the admin user may log in | `sshd -T` | one `allowusers` line = `ADMIN_USER` |
| S5 | SSH key login on | `sshd -T` | `pubkeyauthentication yes` |
| S6 | SSH forwarding off, few tries, short grace | `sshd -T` | `x11forwarding`, `allowagentforwarding`, `allowtcpforwarding` = `no`; `maxauthtries 3`; `logingracetime 30` |
| S7 | Port 22 only on the Tailscale address | `ss -tln` | only `TS_IP:22` |
| S8 | No passwordless sudo | `grep NOPASSWD /etc/sudoers /etc/sudoers.d/` | no match |
| Y1 | Automatic updates on, reboot at 04:30 | `apt-config dump` | `Automatic-Reboot "true"`, `Automatic-Reboot-Time "04:30"`, `Periodic::Unattended-Upgrade "1"` |
| Y2 | fail2ban guards SSH | `fail2ban-client status sshd` | jail answers |
| Y3 | Unneeded services off | `systemctl is-active` | none of multipathd, open-iscsi, iscsid, apport, lxd-installer.socket active |
| Y4 | AppArmor on | `aa-status` | enabled, profiles in enforce |
| Y5 | Network hardening values | `sysctl -n` | rp_filter 2, no redirects/source route, log_martians 1, syncookies 1; no `ip_forward=0` from Vigía |
| Y6 | Wifi and Bluetooth blocked | `rfkill list` | all soft-blocked (done 2026-11-29, step 11) |
| Y7 | Default route by cable | `ip route show default` | device `en*`/`eth*` (done 2026-11-29, step 11: `eno1` by DHCP, `/etc/netplan/60-vigia-cable.yaml`) |
| D1 | Docker installed and answering | `docker version` | server and client versions |
| D2 | Admin user not in `docker` or `lxd` group | `id -nG` | no `docker`, no `lxd` |
| D3 | Docker defaults safe | `/etc/docker/daemon.json` | `"ip": "127.0.0.1"`, log `max-size`/`max-file` |
| D4 | No port open to the whole network | `ss -tlnH` | only 127.x, ::1, Tailscale address |
| D5 | Published port stays local | test container `-p 18080:80` | `127.0.0.1:18080` only |
| F1 | Firewall on, safe defaults | `ufw status verbose` | active; deny (incoming), allow (outgoing), deny (routed) |
| F2 | Entry only through Tailscale | `ufw status` | `allow in on tailscale0` |
| F3 | Host cannot talk to the house | `ufw status numbered` | allow out to router 53/tcp, 53/udp, 67/udp first; then deny out to `LAN_CIDR` and `fd00::/8` |
| F4 | Containers cannot talk to the house | `iptables -S DOCKER-USER` | RELATED/ESTABLISHED accept; router 53 accept; DROP to and from `LAN_CIDR` |
| F5 | Host: house blocked, internet works | `ping`, `getent hosts` | router ping fails; 1.1.1.1 and github.com work |
| F6 | Container: house blocked, DNS works | `docker run busybox` | ping to router fails; `nslookup github.com` works |
| V1 | Gatekeeper and worker publish no port; no new listener | `ss -tlnH` | only `:22` and `:443` on the Tailscale address (and local DNS). **PASS 2026-12-11** (block 3 step 10) |
| V2 | `/api/internal` is closed to the outside | From the Mint: `curl -s -o /dev/null -w "%{http_code}" https://<panel-domain>/api/internal/ingest/host` | `404`. **PASS 2026-12-11** |
| V3 | Disk health file is recent | `ls -l /var/lib/vigia/smart.json` | written less than 1 h ago by `vigia-smart.timer`, `smart_status.passed` true. **PASS 2026-12-11** |
| W1 | Journal relay socket is `root:docker 660` | `stat -c "%U:%G %a" /run/vigia/journal.sock` | `root:docker 660`. **PASS 2026-12-12** (block 4 step 8) |
| W2 | Relay runs as a throwaway user and has no network | `systemctl show "vigia-journal@*" -p DynamicUser,PrivateNetwork` | `DynamicUser=yes`, `PrivateNetwork=yes`. **PASS 2026-12-12** |
| W3 | Gatekeeper sees `/run/vigia` read-only | `grep run/vigia infra/compose/docker-compose.yml` | `/run/vigia:/host/vigia-run:ro`. **PASS 2026-12-12** |
| B1 | MANUAL: BIOS administrator password set (kept on paper) | Server keyboard and screen, BIOS setup | Setup asks for the password. **PENDING** (decided 2026-11-29: Arin is not at the server; do it when next in front of it) |
| B2 | MANUAL: boot from USB and network off; internal disk first | BIOS, Boot menu | Only the internal disk boots. **PENDING** (same reason) |
| B3 | MANUAL: Secure Boot on, if the BIOS has it | BIOS, Security/Boot menu | Secure Boot: Enabled, and Ubuntu still boots. **PENDING** (same reason) |
| R1 | MANUAL: router admin password changed (kept on paper or manager) | Router admin page | Default password no longer works. **PENDING** (Arin is not at the router; Digi router, options vary by model) |
| R2 | MANUAL: UPnP off | Router admin page | No UPnP option enabled, or "not possible in this model". **PENDING** |
| R3 | MANUAL: WPS off | Router admin page | WPS disabled. **PENDING** |
| R4 | MANUAL: no port forwarding and no DMZ | Router admin page | Both lists empty. **PENDING** |
| R5 | MANUAL: wifi WPA2/WPA3 with a long password | Router admin page | Security mode WPA2 or WPA3. **PENDING** |
| R6 | MANUAL: remote management off | Router admin page | Option off, or "not possible in this model". **PENDING** |
| R7 | MANUAL: firmware up to date; guest network for TV, plugs and visitors if the model has it | Router admin page | Latest firmware; guest network exists or "not possible". **PENDING** |
| P1 | MANUAL: lid closed 2 hours, max temperature below 90 C | Server, then `~/blindaje/logs/tapa.log` | Never 90 C or more. **PENDING** (2026-12-11: logger running, ends 18:52 UTC) |
| P2 | MANUAL: charger unplugged 5 minutes with lid closed | Server; run `check-connection.sh --require-tailscale` | C6 WARN `Discharging`, back to PASS when plugged in. **PASS 2026-12-11** (about 5 min on battery with lid closed: SSH, Tailscale and panel stayed up; `Full` again after plugging in) |
| P3 | MANUAL: full reboot with lid closed, SSH back without touching the laptop | `ssh -t homelab "sudo reboot"`, wait 3 min | `check-connection.sh --require-tailscale` all PASS, `checklist.sh` no FAIL. **PASS 2026-12-11** (WiFi only; SSH back in under 1 min; `checklist.sh` 31 PASS, 3 expected FAIL: T7 lock off, Y6, Y7 WiFi-only; `check-connection.sh` is for the old Mint) |
| P4 | MANUAL: after the P3 reboot, without touching anything, the panel comes back by itself | From the Mint: `curl -s -o /dev/null -w "%{http_code}" https://<panel-domain>/api/health` | `200` in less than 5 minutes after the reboot. **PASS 2026-12-11** (200 by IP within 2 min; by name after the Mint DNS fix) |
