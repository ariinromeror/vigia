import os
import subprocess
import tempfile
import unittest
from pathlib import Path

import flow
import remote

# A sudo that needs no password, and one that reads it from the first line.
SUDO_FREE = '#!/bin/sh\n[ "$1" = -k ] && shift\nshift\nexec "$@"\n'
SUDO_ASKS = '#!/bin/sh\ncase "$*" in "-k -n true") exit 1 ;; esac\nshift 4\nIFS= read -r password\necho "asked $password"\nexec "$@"\n'


class RemoteCommandTest(unittest.TestCase):
    def run_with(self, sudo):
        with tempfile.TemporaryDirectory() as folder:
            stub = Path(folder, "sudo")
            stub.write_text(sudo)
            stub.chmod(0o755)
            env = {**os.environ, "PATH": f"{folder}:{os.environ['PATH']}"}
            command = remote.remote_command("cat")
            return subprocess.run(["sh", "-c", command], input=b"secret\ndata\n", capture_output=True, env=env).stdout

    def test_the_password_is_not_passed_on_when_sudo_does_not_ask(self):
        self.assertEqual(self.run_with(SUDO_FREE), b"data\n")

    def test_sudo_takes_the_first_line_when_it_asks(self):
        self.assertEqual(self.run_with(SUDO_ASKS), b"asked secret\ndata\n")


class RemoteTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        sudo_file = Path(folder.name, "sudo.txt")
        sudo_file.write_text("hunter2\n")
        self.env = {"VIGIA_SSH": "owner@server", "VIGIA_SUDO_FILE": str(sudo_file), "VIGIA_SSH_OPTS": "-p 2222"}
        self.calls = []

    def runner(self, returncode=0):
        def run(argv, **kwargs):
            self.calls.append((argv, kwargs))
            return subprocess.CompletedProcess(argv, returncode, b"out", b"server noise")

        return run

    def test_secrets_go_in_by_the_input_and_never_as_arguments(self):
        server = remote.Remote(self.env, self.runner())
        self.assertEqual(server.code("confirm", b"123456\n"), b"out")
        server.ask(b'{"code":"654321"}')
        for argv, kwargs in self.calls:
            self.assertNotRegex(" ".join(argv), "hunter2|123456|654321")
            self.assertEqual(argv[:6], ["ssh", "-o", "BatchMode=yes", "-p", "2222", "owner@server"])
            self.assertTrue(kwargs["capture_output"])
        self.assertEqual(self.calls[0][1]["input"], b"hunter2\n123456\n")
        self.assertIn("bash /usr/local/lib/vigia/installer-code.sh confirm", self.calls[0][0][6])
        self.assertIn("python3 -I /usr/local/lib/vigia/installer-ask.py", self.calls[1][0][6])

    def test_a_failed_connection_is_named_without_its_output(self):
        server = remote.Remote(self.env, self.runner(returncode=255))
        with self.assertRaisesRegex(flow.ServerError, "^INSTALLER_CODE_CONNECTION_LOST$"):
            server.code("new", b"")

        def slow(argv, **kwargs):
            raise subprocess.TimeoutExpired(argv, 1)

        with self.assertRaisesRegex(flow.ServerError, "^INSTALLER_CODE_CONNECTION_LOST$"):
            remote.Remote(self.env, slow).code("new", b"")

    def test_a_password_file_that_cannot_be_read_is_named_without_its_path(self):
        server = remote.Remote({**self.env, "VIGIA_SUDO_FILE": "/nonexistent/sudo.txt"}, self.runner())
        with self.assertRaisesRegex(flow.ServerError, "^INSTALLER_CODE_SUDO_FILE_UNREADABLE$"):
            server.code("new", b"")
        self.assertEqual(self.calls, [])

    def test_a_missing_setting_is_named(self):
        for name in ("VIGIA_SSH", "VIGIA_SUDO_FILE"):
            env = {key: value for key, value in self.env.items() if key != name}
            with self.assertRaisesRegex(ValueError, f"INSTALLER_CODE_MISSING_SETTING: {name}"):
                remote.Remote(env)


if __name__ == "__main__":
    unittest.main()
