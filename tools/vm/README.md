# Test machine for the installer

`start-test-vm.sh` makes a clean Ubuntu LTS server (26.04, the release of the author's server) under
QEMU/KVM, so the installer in `infra/install/` and `docs/install.md` can be tried on a machine that has
nothing of Vigia. Nothing is written inside the repository: files live in `~/.cache/vigia-vm`.

## What it makes

- Disk of 20 GB on top of Canonical's cloud image (downloaded once, checked against its `SHA256SUMS` on every start).
- With `VIGIA_VM_DATA_GB=60`, a second empty disk (serial `vigiadata`); `--fresh` deletes it too.
- 2 GB of memory, 2 cores, KVM. The disk is virtual, so it has no SMART (this is on purpose: Vigia must stay green).
- User `tester` with passwordless `sudo` and your public key (`~/.ssh/id_ed25519.pub`, or `VIGIA_VM_KEY`).
- ssh on `127.0.0.1:2222`. The machine reaches the internet but nothing reaches it, except through
  Tailscale once you install it inside.
- Nothing else is installed: Docker and Tailscale are added by hand, following `docs/install.md`.

## Use

```bash
tools/vm/start-test-vm.sh            # start (keeps the disk)
tools/vm/start-test-vm.sh --fresh    # delete the disk and start from zero
tools/vm/start-test-vm.sh ssh        # log in; or: tools/vm/start-test-vm.sh ssh 'sudo vigia check'
tools/vm/start-test-vm.sh status
tools/vm/start-test-vm.sh stop
```

It refuses to start with less than 4 GB of memory available. With the machine running, do not run heavy
tests on the same computer.

## Copy files in

```bash
scp -P 2222 -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null dist/* tester@127.0.0.1:
```

## Try an installer that is not published

```bash
bash infra/install/make-bundle.sh "$(git rev-parse --short=7 HEAD)" v0.0.0-test /tmp/vigia-dist
# copy /tmp/vigia-dist/{install.sh,vigia-bundle.tar.gz,SHA256SUMS} to the machine, then there:
sudo bash install.sh --bundle ./vigia-bundle.tar.gz
```

The images come from GHCR by the commit's short sha, so that commit must have finished its CI on GitHub.

## Tailscale and the lock

The machine must join the tailnet like any other server. With Tailnet Lock on, a trusted device
(`tailscale lock sign nodekey:...`) must sign it, and the access rules must let your computer reach it on
ports 22 and 443. HTTPS Certificates must be on. Remove the machine from the Tailscale console when you delete it.

## Without a tailnet

`tailscale-stand-in.sh` answers the three commands Vigia calls (`ip -4`, `status --json`, `cert`) and
creates a dummy `tailscale0` interface with `100.64.0.10`. The panel is `https://panel.example.test`,
with a self-signed certificate. **Test machine only, never on a server.** It is how the jump from
`v1.0.0` to v2 is tried with the published releases. Use a separate folder and a throwaway key:

```bash
export VIGIA_VM_DIR="$HOME/.cache/vigia-vm-jump"; mkdir -p "$VIGIA_VM_DIR"
ssh-keygen -q -t ed25519 -N '' -f "$VIGIA_VM_DIR/key"
export VIGIA_VM_KEY="$VIGIA_VM_DIR/key.pub"
eval "$(ssh-agent)"; ssh-add -q "$VIGIA_VM_DIR/key"
tools/vm/start-test-vm.sh
scp -P 2222 -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null tools/vm/tailscale-stand-in.sh tester@127.0.0.1:
```

On the machine, install Docker ([`docs/install.md`](../../docs/install.md) §1) and then:

```bash
sudo bash tailscale-stand-in.sh install && tailscale ip -4
curl -fsSLO https://github.com/ariinromeror/vigia/releases/download/v1.0.0/install.sh
sudo VIGIA_TLS_MODE=tailscale bash install.sh --version v1.0.0
sudo vigia update v2.0.0-beta.6    # and back with: sudo vigia update v1.0.0
```

To open the panel, forward a port from this computer and point the name at it in the test browser
(Chromium: `--host-resolver-rules="MAP panel.example.test:443 127.0.0.1:8443"`, accepting the certificate):

```bash
ssh -p 2222 -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -L 8443:100.64.0.10:443 tester@127.0.0.1
```

When done: `tools/vm/start-test-vm.sh stop`, `ssh-agent -k` and delete `$VIGIA_VM_DIR`.

## Errors

| Code | Fix |
|------|-----|
| `VM_MISSING_TOOL` | Install what it names. |
| `VM_NO_KVM` | Add your user to the `kvm` group and log in again. |
| `VM_NO_KEY` | Make a key or set `VIGIA_VM_KEY`. |
| `VM_LOW_MEMORY` | Less than 4 GB available; close programs. |
| `VM_DOWNLOAD_FAILED` / `VM_IMAGE_CHECKSUM` | Check the network; delete the image in `~/.cache/vigia-vm` and retry. |
| `VM_NO_SSH` | Read `~/.cache/vigia-vm/console.log`. |
| `TS_STAND_IN_UNKNOWN` | The stand-in was asked for a command it does not answer. |
| `TS_STAND_IN_NOT_ROOT` / `TS_STAND_IN_REAL_TAILSCALE` | Run `install` with `sudo`, on a machine without the real Tailscale. |

## A machine that looks like the real server

`server-like.sh` installs the official Docker one version behind, closes `ufw` except ssh, and adds
Tailscale's forward chain with a stand-in `tailscale0`. With a second disk (`VIGIA_VM_DATA_GB=60`) it makes the
group `ubuntu-vg` there; the root disk is not on LVM, so run `disk.sh` with `VIGIA_VG=ubuntu-vg`. It is idempotent and runs inside the machine:

```bash
tools/vm/start-test-vm.sh ssh 'sudo bash -s' < tools/vm/server-like.sh
```
