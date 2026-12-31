import contextlib
import io
import json
import unittest

import flow

PNG = b"\x89PNG\r\n\x1a\n" + b"image"
SECRET = b"otpauth://totp/x?secret=JBSWY3DPEHPK3PXP"


class Server:
    """Answers each order with what the test says; an exception is raised instead."""

    def __init__(self, **answers):
        self.answers = {"new": PNG, "confirm": b"CONFIRMED\n", "discard": b"DISCARDED\n", **answers}
        self.calls = []

    def __call__(self, command, data):
        self.calls.append((command, data))
        answer = self.answers[command]
        if isinstance(answer, list):
            answer = answer.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer

    @property
    def orders(self):
        return [command for command, _ in self.calls]


def lost():
    return flow.ServerError("INSTALLER_CODE_CONNECTION_LOST")


def printed(action):
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        result = action()
    return result, out.getvalue(), err.getvalue()


class EnrolmentTest(unittest.TestCase):
    def enrol(self, **answers):
        server = Server(**answers)
        enrolment = flow.Enrolment(server)
        return server, enrolment, enrolment.start()

    def test_a_good_code_enrols(self):
        server, enrolment, image = self.enrol()
        self.assertEqual(image, PNG)
        self.assertEqual(enrolment.submit(" 123 456 "), flow.DONE)
        self.assertEqual(server.calls[-1], ("confirm", b"123456\n"))
        enrolment.cancel()
        self.assertEqual(server.orders, ["new", "confirm"])
        self.assertEqual(printed(lambda: flow.report(enrolment)), (0, "ENROLLED\n", ""))

    def test_closing_the_window_keeps_the_old_key(self):
        server, enrolment, _ = self.enrol()
        enrolment.cancel()
        enrolment.cancel()
        self.assertEqual(server.orders, ["new", "discard"])
        self.assertEqual(printed(lambda: flow.report(enrolment)), (1, "CANCELLED\n", ""))

    def test_a_wrong_code_lets_you_try_again(self):
        server, enrolment, _ = self.enrol(confirm=[b"WRONG\n", b"CONFIRMED\n"])
        self.assertEqual(enrolment.submit("000000"), flow.WRONG)
        self.assertIsNone(enrolment.outcome)
        self.assertEqual(enrolment.submit("111111"), flow.DONE)
        self.assertEqual(server.orders, ["new", "confirm", "confirm"])

    def test_what_is_not_six_digits_is_not_sent(self):
        server, enrolment, _ = self.enrol()
        for typed in ("", "12345", "1234567", "12a456", "¹²³⁴⁵⁶"):
            self.assertEqual(enrolment.submit(typed), flow.SIX_DIGITS)
        self.assertEqual(server.orders, ["new"])

    def test_the_fifth_wrong_code_ends_the_enrolment(self):
        server, enrolment, _ = self.enrol(confirm=b"DISCARDED\n")
        self.assertEqual(enrolment.submit("000000"), flow.DISCARDED)
        self.assertEqual(enrolment.outcome, "CANCELLED")

    def test_a_broken_connection_discards_and_says_so(self):
        server, enrolment, _ = self.enrol(confirm=lost())
        self.assertEqual(enrolment.submit("123456"), flow.LOST)
        self.assertEqual(server.orders, ["new", "confirm", "discard"])
        # The server may already have saved the new key when the answer got lost.
        self.assertIn("No borres nada", flow.LOST)
        _, out, err = printed(lambda: flow.report(enrolment))
        self.assertEqual(out, "CANCELLED\n")
        self.assertEqual(err, "installer-code: INSTALLER_CODE_CONNECTION_LOST\n")

    def test_a_broken_connection_before_the_image_is_named(self):
        server, enrolment, image = self.enrol(new=lost(), discard=lost())
        self.assertIsNone(image)
        self.assertEqual(server.orders, ["new", "discard"])
        _, out, err = printed(lambda: flow.report(enrolment))
        self.assertEqual((out, err), ("CANCELLED\n", "installer-code: INSTALLER_CODE_CONNECTION_LOST\n"))

    def test_what_comes_from_the_server_is_never_printed(self):
        for answers in ({"new": SECRET}, {"confirm": SECRET}):

            def run():
                _, enrolment, image = self.enrol(**answers)
                message = enrolment.submit("123456") if image else ""
                flow.report(enrolment)
                return message

            message, out, err = printed(run)
            self.assertNotIn("JBSWY", message + out + err)
            self.assertEqual(err, "installer-code: INSTALLER_CODE_BAD_ANSWER\n")


JOB = b'{"job":"remove","requestId":"r-1","id":"my-app"}'
NOT_READY = b'{"ok":false,"error":"NOT_READY"}\n'


class AskTest(unittest.TestCase):
    def sender(self, *answers):
        self.sent, waiting = [], list(answers)

        def send(payload):
            self.sent.append(json.loads(payload))
            answer = waiting.pop(0)
            if isinstance(answer, Exception):
                raise answer
            return answer

        return send

    def ask(self, send, twice=False):
        return list(flow.ask(send, flow.parse_job(JOB), "123 456", twice, sleep=lambda _: None))

    def test_ask_puts_the_code_in_and_prints_only_the_answer(self):
        answers, out, err = printed(lambda: self.ask(self.sender(NOT_READY)))
        self.assertEqual(answers, ['{"ok":false,"error":"NOT_READY"}'])
        self.assertEqual(self.sent, [{**json.loads(JOB), "code": "123456"}])
        self.assertEqual((out, err), ("", ""))

    def test_twice_sends_the_same_request_again(self):
        wrong = b'{"ok":false,"error":"CODE_WRONG","triesLeft":4}\n'
        answers = self.ask(self.sender(NOT_READY, lost(), wrong), twice=True)
        self.assertEqual(answers[1], wrong.decode().strip())
        self.assertEqual(self.sent[0], self.sent[2])

    def test_the_first_request_is_not_repeated_by_itself(self):
        with self.assertRaises(flow.ServerError):
            self.ask(self.sender(lost()))
        self.assertEqual(len(self.sent), 1)

    def test_an_answer_that_is_not_one_is_refused_without_repeating_it(self):
        for answer in (SECRET, b'"text"', b'{"code":"123456"}', b"\xff"):
            with self.assertRaisesRegex(flow.ServerError, "^INSTALLER_CODE_BAD_ANSWER$"):
                self.ask(self.sender(answer))

    def test_a_job_that_is_not_an_object_is_refused(self):
        for job in (b"", b"[1]", b"{broken", b"\xff"):
            with self.assertRaisesRegex(ValueError, "INSTALLER_CODE_BAD_JOB"):
                flow.parse_job(job)


if __name__ == "__main__":
    unittest.main()
