# Test machine for the installer

`start-test-vm.sh` makes a clean Ubuntu LTS server (26.04, the release of the author's server) under
QEMU/KVM, so the installer in `infra/install/` and `docs/install.md` can be tried on a machine that has
nothing of Vigia. Nothing is written inside the repository: files live in `~/.cache/vigia-vm`.

## What it makes

- Disk of 20 GB on top of Canonical's cloud image (downloaded once, checked against its `SHA256SUMS` on every start).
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

## Errors

| Code | Fix |
|------|-----|
| `VM_MISSING_TOOL` | Install what it names. |
| `VM_NO_KVM` | Add your user to the `kvm` group and log in again. |
| `VM_NO_KEY` | Make a key or set `VIGIA_VM_KEY`. |
| `VM_LOW_MEMORY` | Less than 4 GB available; close programs. |
| `VM_DOWNLOAD_FAILED` / `VM_IMAGE_CHECKSUM` | Check the network; delete the image in `~/.cache/vigia-vm` and retry. |
| `VM_NO_SSH` | Read `~/.cache/vigia-vm/console.log`. |
