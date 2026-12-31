"""What the enrolment window does, without the window.

The functions that talk with the server are handed in, so all of it can be tested without one.
Nothing that comes from the server is ever printed, except an installer answer that parses as one.
"""
import json
import re
import sys
import time

ENROL_TEXT = (
    'Escanéalo con tu app de códigos. Saldrá como "Vigía instalar". '
    "Después escribe aquí las 6 cifras."
)
SIX_DIGITS = "Son 6 cifras."
WRONG = "Ese código no vale. Prueba con el siguiente."
DONE = "Listo. Ya está «Vigía instalar»."
DISCARDED = "Demasiados códigos malos. La clave nueva se ha tirado. Cierra y vuelve a empezar."
LOST = (
    "No hay respuesta buena del servidor. No borres nada en tu app de códigos todavía: "
    "cierra y vuelve a empezar."
)

PNG_START = b"\x89PNG\r\n\x1a\n"
BAD_ANSWER = "INSTALLER_CODE_BAD_ANSWER"
# The socket takes one job at a time and is busy until the previous container ends.
BUSY_TRIES = 15
BUSY_WAIT_S = 2


class ServerError(Exception):
    """The server could not be asked, or did not answer as expected. The message is only a name."""


def clean_code(typed):
    """The 6 digits, or None. Authenticator apps show them in two groups."""
    digits = "".join(typed.split())
    return digits if re.fullmatch("[0-9]{6}", digits) else None


class Enrolment:
    """One enrolment. `server(order, data)` runs installer-code.sh there and returns its output."""

    def __init__(self, server):
        self.server = server
        self.outcome = None
        self.problem = None

    def start(self):
        """The QR image, or None when there is nothing to show."""
        try:
            image = self.server("new", b"")
            if not image.startswith(PNG_START):
                raise ServerError(BAD_ANSWER)
        except ServerError as error:
            self._give_up(error)
            return None
        return image

    def submit(self, typed):
        """Checks what was typed and returns what to tell the person."""
        digits = clean_code(typed)
        if digits is None:
            return SIX_DIGITS
        try:
            word = self.server("confirm", f"{digits}\n".encode()).strip()
            if word not in (b"CONFIRMED", b"WRONG", b"DISCARDED"):
                raise ServerError(BAD_ANSWER)
        except ServerError as error:
            self._give_up(error)
            return LOST
        if word == b"WRONG":
            return WRONG
        self.outcome = "ENROLLED" if word == b"CONFIRMED" else "CANCELLED"
        return DONE if word == b"CONFIRMED" else DISCARDED

    def cancel(self):
        """Throws the new key away. The one in use stays. Does nothing once there is an outcome."""
        if self.outcome:
            return
        self.outcome = "CANCELLED"
        try:
            self.server("discard", b"")
        except ServerError as error:
            # A key left there opens nothing, and the next enrolment replaces it.
            self.problem = self.problem or str(error)

    def _give_up(self, error):
        self.problem = str(error)
        self.cancel()


def report(enrolment):
    """The only thing an enrolment leaves in the terminal. Returns the exit status."""
    if enrolment.problem:
        print(f"installer-code: {enrolment.problem}", file=sys.stderr)
    print(enrolment.outcome, flush=True)
    return 0 if enrolment.outcome == "ENROLLED" else 1


def parse_job(data):
    try:
        job = json.loads(data.decode("utf-8"))
    except ValueError:
        job = None
    if not isinstance(job, dict):
        raise ValueError("INSTALLER_CODE_BAD_JOB: the input has to be one JSON object")
    return job


def _answer_line(data):
    try:
        answer = json.loads(data.decode("utf-8"))
    except ValueError:
        answer = None
    if not isinstance(answer, dict) or not isinstance(answer.get("ok"), bool):
        raise ServerError(BAD_ANSWER)
    # Written again, so that nothing odd reaches the terminal.
    return json.dumps(answer, separators=(",", ":"))


def ask(send, job, typed, twice, sleep=time.sleep):
    """Puts the code in the job, sends it and yields each answer. `send` talks with the socket."""
    payload = json.dumps({**job, "code": clean_code(typed)}).encode()
    yield _answer_line(send(payload))
    if not twice:
        return
    for attempt in range(1, BUSY_TRIES + 1):
        sleep(BUSY_WAIT_S)
        try:
            data = send(payload)
            break
        except ServerError:
            if attempt == BUSY_TRIES:
                raise
    yield _answer_line(data)
