# ADR 0024: The installer is a separate, one-shot container

Status: accepted (2026-12-31)

## Context

Vigia is going to install programs on the server. Whatever does that can create containers, so it is as
powerful as root. The API faces the browser and must not hold that power, and neither must the gatekeeper,
which already runs all the time.

## Decisions

- **A separate piece that only exists while it works.** A systemd socket (`/run/vigia/installer.sock`,
  group `docker`, `0660`, `MaxConnections=1`) starts `installer-run.sh`, which runs one container of the
  `vigia-installer` image with `run --rm` and removes it at the end. At rest there is no process.
- **Its own 6-digit code.** The API carries the code but never sees the key: it is a root-only file that
  only the installer reads. Taking over the API is not enough to install anything.
- **Facts are measured outside and judged inside.** The host wrapper checks the firewall table and the
  disk and measures the free space, and passes them as three variables. It decides nothing. The rules live
  in `run-job.ts`, with tests. A missing fact counts as bad.
- **The request is never stored.** It is read once (16,385 bytes at most, 10 seconds), goes to the
  container through a pipe and is not written to a file or put in the arguments of a command, because it
  carries the code and the settings of the program.
- **The caller is let go early, the slot is not.** The wrapper sends the first line of the container, ends
  its side of the connection and waits for the container to end. One job runs at a time. Closing the file
  descriptor is not enough: systemd keeps a copy of the connection while the unit runs, so the wrapper
  shuts the writing side down (found on the test machine).
- **One lock for the state of the code.** The enrolment is run by hand and does not go through the socket,
  so `installer-run.sh` and `installer-code.sh` both take a lock on the state folder and keep it until
  their container ends (attack of 2026-12-31: at the same time, an enrolment could fail half way).
- **The disk check reads without the LVM lock** (`lvs --nolocking`): the service has a read-only `/run`,
  and making the lock folder writable would open the sandbox only to read two names.
- **Little to stand on.** Root inside the container (it reads root-only files) with every capability
  dropped, no new privileges, read-only, 128 MB, 64 processes, its own network (`installer_net`) with only
  the way out to the registry and Sigstore.
- **No Docker socket until block 3.** No job installs anything yet, so nothing needs it. From the day it is
  mounted, **whoever takes over this container has root on the server**: every change to it must be
  reviewed with that in mind.
- **Off unless prepared.** `prepare-programs.sh` is run once by hand. Without `/etc/vigia/programs.conf`,
  an install or an update adds none of these pieces.

## Consequences

- The image is the seventh one Vigia publishes. A release pins it by digest like the others. The server
  downloads it on the first job, not on update, because it sits behind a compose profile.
- One job at a time means that whoever can open the socket can keep it busy. Closing what is public must
  also be possible on the server without it (to be settled in block 4).
- A request costs a container start, about a second. Installs are rare and take far longer.
- `vigia uninstall` removes the socket and the scripts and keeps `/etc/vigia` (with the key) and the disk
  of the programs. `--purge` removes `/etc/vigia` too; the disk is never deleted automatically.
