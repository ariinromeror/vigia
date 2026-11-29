# Server hardening log

No secrets, IPs or usernames here (those live in `~/blindaje/local.env` on the server).

## Step 2 — Repo with gitleaks and SSH key

- Repo created. `.githooks/pre-commit` runs gitleaks on staged changes; a fake token commit was rejected.
- SSH key `ed25519` with passphrase on the workstation; public key installed on the server after comparing the host fingerprint on the server screen.
- `ssh homelab` works with no password prompt (key loaded in the agent). Template: `infra/blindaje/ssh-config.example`.
- Why: a key with a passphrase cannot be used if the file is stolen, and the key lets later steps disable password login.
