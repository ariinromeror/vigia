# Server hardening log

No secrets, IPs or usernames here (those live in `~/blindaje/local.env` on the server).

## Step 2 — Repo with gitleaks and SSH key

- Repo created. `.githooks/pre-commit` runs gitleaks on staged changes; a fake token commit was rejected.
- SSH key `ed25519` with passphrase on the workstation; public key installed on the server after comparing the host fingerprint on the server screen.
- `ssh homelab` works with no password prompt (key loaded in the agent). Template: `infra/blindaje/ssh-config.example`.
- Why: a key with a passphrase cannot be used if the file is stolen, and the key lets later steps disable password login.

## Step 3 — Baseline: connection checker, Lynis "before", name, closed lid

- `infra/blindaje/check-connection.sh` (run on the Mint, no sudo): key loaded (C1), connection (C2), remote user (C3), Tailscale address (C4, warning until Step 7), temperature (C5), battery (C6). Pure functions are covered by bats.
- `03-baseline.sh` on the server: Lynis audit, full upgrade (41 packages), hostname `homelab`, lid switch ignored, `consoleblank=60` in GRUB.
- **Lynis "before": hardening index 60.** One warning: PKGS-7392 (vulnerable packages; fixed by the full upgrade that ran right after the audit).
- Main suggestions (handled in later steps): no firewall (FIRE-4590, Step 10), SSH hardening (SSH-7408, Step 7), fail2ban (DEB-0880, Step 8), auditd/accounting (ACCT-*), login.defs password policy (AUTH-*), banners, USB storage, unused network protocols.
- Checklist group `L` before the script: L1 and L3 already PASS, L2 FAIL (screen never blanked).
- Why: measure first so the "after" score in Step 12 shows real progress; the lid setting lets the laptop run closed as a server.
