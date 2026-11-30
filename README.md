# Vigía

Home server project (HomeLab): a hardened laptop-server watched by Vigía.

Status: Block 1 done with pending points (hardening). Lynis hardening index 60 -> 70, no warnings, full checklist 34 PASS / 0 FAIL. Still open, need physical access: lid-closed test, charger test, full reboot test (P1-P3), BIOS (B1-B3) and router (R1-R7). See `infra/blindaje/CHECKLIST.md`.


## Deploying

First deployment on the server (run from the workstation; every `sudo` is typed by the owner):

1. Copy the stack: `scp -r infra/compose homelab:~/vigia-compose`
2. Create the secrets (asks for domain, email and Cloudflare token, never echoes them): `ssh -t homelab "sudo bash ~/vigia-compose/init-secrets.sh"`
3. Deploy a version (short sha of a green CI run on `main`): `ssh -t homelab "sudo bash ~/vigia-compose/deploy.sh <sha>"`
4. Create the only user (password + authenticator QR), inside the running API container:
   `ssh -t homelab "sudo docker compose --project-directory /opt/vigia -f /opt/vigia/docker-compose.yml --env-file /opt/vigia/.env exec api node apps/api/src/cli/create-user.ts"`

Use `exec`, not `run`: the API has a fixed address in its private network and a second container fails with "Address already in use".

The panel domain (`VIGIA_DOMAIN`) must be a DNS-only `A` record pointing to the server's Tailscale IP; it only opens from devices inside the tailnet.
