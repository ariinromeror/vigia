#!/usr/bin/env python3
"""Sends one request (JSON on stdin) to the installer socket and shows the answer.

Usage: installer-ask.py [SOCKET] < request.json
"""
import socket
import sys

SOCKET = "/run/vigia/installer.sock"


def exchange(path: str, request: bytes) -> bytes:
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as connection:
        connection.connect(path)
        answer = b""
        try:
            connection.sendall(request)
            connection.shutdown(socket.SHUT_WR)
        except OSError:
            pass  # the other side may already be done: what it said is still there to read
        try:
            while chunk := connection.recv(4096):
                answer += chunk
        except OSError:
            pass  # a request cut at the limit ends in a reset, after the answer
        return answer


def main() -> int:
    path = sys.argv[1] if len(sys.argv) > 1 else SOCKET
    try:
        answer = exchange(path, sys.stdin.buffer.read())
    except OSError as error:
        print(f"installer-ask: INSTALLER_SOCKET_UNREACHABLE: {path}: {error.strerror}", file=sys.stderr)
        return 1
    if not answer:
        print("installer-ask: INSTALLER_NO_ANSWER: busy with another job, or it failed", file=sys.stderr)
        return 1
    sys.stdout.buffer.write(answer)
    return 0


if __name__ == "__main__":
    sys.exit(main())
