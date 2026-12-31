"""Runs the two server scripts over ssh with sudo.

Passwords, codes and requests only travel by the input, never as arguments of a command,
and what the server says on its error output is thrown away.
"""
import os
import shlex
import subprocess
from pathlib import Path

import flow

LIB = "/usr/local/lib/vigia"
# The first use of an image downloads it.
TIMEOUT_S = 600


def remote_command(program):
    """Feeds the first line of the input to sudo; if sudo asks for nothing, drops it instead."""
    return (
        f"if sudo -k -n true 2>/dev/null; then IFS= read -r _; exec sudo -n {program}; "
        f'else exec sudo -k -S -p "" {program}; fi'
    )


class Remote:
    def __init__(self, env=os.environ, run=subprocess.run):
        for name in ("VIGIA_SSH", "VIGIA_SUDO_FILE"):
            if not env.get(name):
                raise ValueError(f"INSTALLER_CODE_MISSING_SETTING: {name}")
        self.target = env["VIGIA_SSH"]
        self.sudo_file = env["VIGIA_SUDO_FILE"]
        self.options = shlex.split(env.get("VIGIA_SSH_OPTS", ""))
        self._run = run

    def code(self, order, data):
        return self._send(f"bash {LIB}/installer-code.sh {order}", data)

    def ask(self, request):
        return self._send(f"python3 -I {LIB}/installer-ask.py", request)

    def _send(self, program, data):
        try:
            password = Path(self.sudo_file).read_bytes().split(b"\n")[0]
        except OSError:
            raise flow.ServerError("INSTALLER_CODE_SUDO_FILE_UNREADABLE") from None
        argv = ["ssh", "-o", "BatchMode=yes", *self.options, self.target, remote_command(program)]
        try:
            done = self._run(argv, input=password + b"\n" + data, capture_output=True, timeout=TIMEOUT_S)
        except (OSError, subprocess.TimeoutExpired):
            raise flow.ServerError("INSTALLER_CODE_CONNECTION_LOST") from None
        if done.returncode != 0:
            raise flow.ServerError("INSTALLER_CODE_CONNECTION_LOST")
        return done.stdout
