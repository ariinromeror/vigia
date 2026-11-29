# Emergency sheet

No secrets in this file. It only says what to do and where things are.
Order for every case: **1. Cut access → 2. Change keys → 3. Check.** Do 1 first, even if you are unsure.

## Where the papers are
- Location: _(Arin writes only WHERE, never WHAT, e.g. "second drawer, grey folder")_.
- On paper: BIOS admin password, router admin password, Tailnet Lock disablement secrets (3), backup codes for Google, GitHub and Cloudflare.
- Not on paper (password manager): everything else.

## Case 1 — iPhone lost or stolen
1. **Cut access:** remove it from Tailscale (https://login.tailscale.com/admin/machines → the phone → Delete). Lock/erase it (https://www.icloud.com/find). Google devices: https://myaccount.google.com/device-activity → sign out. GitHub: https://github.com/settings/sessions → revoke all.
2. **Change keys:** authenticator app codes live on the phone: on the new phone, reset two-step for Google, GitHub and Cloudflare with the paper backup codes. Change the Google password.
3. **Check:** https://github.com/settings/security-log and Google security page show no unknown sign-in.

## Case 2 — The server laptop is stolen
1. **Cut access:** Tailscale console → delete `homelab`. With Tailnet Lock on, the stolen machine is also not trusted; if it was a trusted signer, use a disablement secret (see below) only if needed. Change the router wifi password.
2. **Change keys:** every key that lived on it: Groq (https://console.groq.com/keys), Cloudflare token (https://dash.cloudflare.com/profile/api-tokens), the portero signing key (new pair), any Docker env file. The disk is **not** encrypted (accepted risk), so assume all of it is readable.
3. **Check:** GitHub deploy keys / SSH keys (https://github.com/settings/keys) — remove the server's.

## Case 3 — A key leaks (Groq, DNS token, portero signing key)
1. **Cut access:** revoke it at the source: Groq keys page, Cloudflare API tokens page. For the portero key: stop the portero container (`ssh homelab "sudo docker ps"` to find it, then `sudo docker stop <name>`); the portero does not exist yet.
2. **Change keys:** create a new one, paste it in Vigía (Settings → Connections) or in the server's env file. If it was committed to git, treat it as public: revoke first, clean history second.
3. **Check:** Groq usage page and Cloudflare audit log show no use you do not recognize.

## Case 4 — Someone got into an account (Google, GitHub, Cloudflare, Tailscale)
1. **Cut access:** change the password; revoke all sessions (Google: https://myaccount.google.com/security → sign out everywhere; GitHub: https://github.com/settings/sessions). Remove unknown passkeys and tokens (https://github.com/settings/tokens).
2. **Change keys:** the account's backup codes (regenerate, burn the old paper). Because Google is the root of other accounts, check recovery email and phone there first.
3. **Check:** security logs of each account; Tailscale console → Machines and Logs for a device that is not yours.

## Case 5 — Vigía or Tailscale warn about an access I do not recognise
1. **Cut access:** Tailscale console → delete the unknown device. If unsure, remove all but your own and re-add later.
2. **Change keys:** if it signed in to SSH, assume the key could be copied: make a new SSH key, replace it in `authorized_keys`.
3. **Check:** on the server, `ssh homelab "sudo journalctl -u ssh --since '2 days ago' | tail -50"` and `ssh homelab "sudo fail2ban-client status sshd"`. When Vigía exists, its audit page too.

## Case 6 — Claude (or I) cannot get in any more
1. **Cut access:** nothing to cut. Do not open ports on the router.
2. **Recover:** go in front of the server (keyboard and screen). Log in locally. The firewall has a plan B: `sudo ufw disable` gives entry again from the house network, then fix and `sudo ufw enable`. The SSH settings are in `/etc/ssh/sshd_config.d/10-vigia.conf` and `ssh.socket.d/10-vigia.conf` (see `blindaje.md`, Step 7). Tailscale: `sudo tailscale up`.
3. **Check:** run `sudo bash ~/blindaje/checklist.sh` and `check-connection.sh --require-tailscale`.

## Tailnet Lock
- The 3 disablement secrets are on paper, kept by Arin (see "Where the papers are").
- Use: `tailscale lock disable <secret>`, or the console, Device management, "Disable Tailnet Lock".
- If both trusted devices (Mint and server) are lost, only a disablement secret can recover the tailnet.
