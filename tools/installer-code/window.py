#!/usr/bin/env python3
"""The window on the owner's computer: enrol the installer's code, or approve one job with it.

Usage: window.py enroll
       window.py ask "<what is being approved>" [--twice] < job.json
Settings: VIGIA_SSH, VIGIA_SUDO_FILE, VIGIA_SSH_OPTS (see README.md).
Nothing is written to disk: the QR image is only ever in memory, and core dumps are off.
"""
import ctypes
import resource
import signal
import sys

sys.dont_write_bytecode = True
import code_window  # noqa: E402
import flow  # noqa: E402
import remote  # noqa: E402

USAGE = 'usage: window.py enroll | window.py ask "<what is being approved>" [--twice]'
PR_SET_DUMPABLE = 4


def no_dumps():
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    # The limit alone does not stop a dump that is piped to another program.
    ctypes.CDLL(None).prctl(PR_SET_DUMPABLE, 0)


def run_enrol(server):
    enrolment = flow.Enrolment(server.code)

    def submit(window, typed):
        message = enrolment.submit(typed)
        if enrolment.outcome == "ENROLLED":
            window.finish(message)
        elif enrolment.outcome:
            window.stop(message)
        else:
            window.retry(message)

    try:
        image = enrolment.start()
        if image:
            code_window.show(code_window.CodeWindow(flow.ENROL_TEXT, "Comprobar código", submit, png=image, cancel=True))
    except KeyboardInterrupt:
        pass
    finally:
        enrolment.cancel()
    return flow.report(enrolment)


def run_ask(server, text, job, twice):
    result = []

    def submit(window, typed):
        if flow.clean_code(typed) is None:
            window.retry(flow.SIX_DIGITS)
            return
        try:
            for line in flow.ask(server.ask, job, typed, twice):
                print(line, flush=True)
            result.append(0)
        except flow.ServerError as error:
            print(f"installer-code: {error}", file=sys.stderr)
            result.append(1)
        window.destroy()

    code_window.show(code_window.CodeWindow(text, "Aprobar", submit))
    if not result:
        print("CANCELLED")
        return 1
    return result[0]


def interrupted(*_):
    raise KeyboardInterrupt


def main(args):
    enrol = args == ["enroll"]
    approve = args[:1] == ["ask"] and len(args) in (2, 3) and args[2:] in ([], ["--twice"])
    if not (enrol or approve):
        print(USAGE, file=sys.stderr)
        return 2
    no_dumps()
    # Until the window is up, a signal must still reach the clean-up.
    for number in code_window.SIGNALS:
        signal.signal(number, interrupted)
    try:
        server = remote.Remote()
        if enrol:
            return run_enrol(server)
        return run_ask(server, args[1], flow.parse_job(sys.stdin.buffer.read()), len(args) == 3)
    except ValueError as error:
        print(f"installer-code: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
