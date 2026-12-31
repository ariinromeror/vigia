# installer-code

The window on the owner's own computer for the installer's own 6-digit code ("Vigía instalar" in the
authenticator app). The server makes the key; it reaches this computer only as a QR image, over ssh and
in memory, and the window never writes it anywhere.

```
server: new key → QR image (PNG) → ssh, memory to memory → window here
        → scan and type the code → the server checks it → window closed
```

Needs Python 3 with GTK 3 (`python3-gi`, `gir1.2-gtk-3.0`), ssh access to the server and sudo there,
and a server prepared with `prepare-programs.sh`.

## Settings

| Variable | What it is |
|---|---|
| `VIGIA_SSH` | `user@server` |
| `VIGIA_SUDO_FILE` | a file readable only by you with the sudo password of the server, on one line |
| `VIGIA_SSH_OPTS` | optional extra ssh options, such as `-p 2222` |

None of them is printed. Keep the password file outside any repository.

## Use

```bash
python3 tools/installer-code/window.py enroll
echo '{"job":"remove","requestId":"<uuid>","id":"my-app"}' \
  | python3 tools/installer-code/window.py ask "Remove my-app"
```

- `enroll` prints `ENROLLED` or `CANCELLED`. Closing the window, cancelling, five minutes without
  touching it or a broken connection throw the new key away; the one in use keeps working.
  Except when the connection breaks right after the code was typed: the server may have saved the new
  key already, so keep both entries in the app and enrol again.
- `ask` puts the typed code in the job, sends it to the installer and prints only its answer.
  With `--twice` it sends it again, to see that a used code is refused.

Errors go to the error output with an `INSTALLER_CODE_*` name. What the server writes there is not shown.

## Test

```bash
python3 -B -m unittest discover tools/installer-code
```
