"""The GTK window itself: a text, a box for the 6 digits, a button and, to enrol, the QR image."""
import signal

import gi

gi.require_version("Gtk", "3.0")
gi.require_version("GdkPixbuf", "2.0")
from gi.repository import GdkPixbuf, GLib, Gtk  # noqa: E402

IDLE_SECONDS = 300
SIGNALS = (signal.SIGINT, signal.SIGTERM, signal.SIGHUP)


def qr_image(png):
    loader = GdkPixbuf.PixbufLoader.new_with_type("png")
    loader.write(png)
    loader.close()
    return Gtk.Image.new_from_pixbuf(loader.get_pixbuf())


def text_label(text):
    return Gtk.Label(label=text, wrap=True, max_width_chars=40, width_chars=40, xalign=0)


class CodeWindow(Gtk.Window):
    """A text, a box for the 6 digits and a button. `submit(window, typed)` decides what happens."""

    def __init__(self, text, action, submit, png=None, cancel=False):
        super().__init__(title="Vigía instalar", resizable=False, window_position=Gtk.WindowPosition.CENTER)
        self.submit = submit
        self.idle = None
        box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=12, margin=24)
        self.image = qr_image(png) if png else None
        if self.image:
            box.add(self.image)
        box.add(text_label(text))
        self.entry = Gtk.Entry(max_length=7, input_purpose=Gtk.InputPurpose.DIGITS, activates_default=True)
        box.add(self.entry)
        self.message = text_label("")
        box.add(self.message)
        buttons = Gtk.Box(spacing=8, halign=Gtk.Align.END)
        self.cancel = Gtk.Button(label="Cancelar") if cancel else None
        if self.cancel:
            self.cancel.connect("clicked", lambda _: self.destroy())
            buttons.add(self.cancel)
        self.action = Gtk.Button(label=action, can_default=True)
        self.action.get_style_context().add_class("suggested-action")
        self.action.connect("clicked", self._press)
        buttons.add(self.action)
        box.add(buttons)
        self.add(box)
        self.action.grab_default()
        self.entry.grab_focus()
        self.connect("key-press-event", self._touched)
        self.connect("button-press-event", self._touched)
        self.connect("destroy", lambda _: Gtk.main_quit())
        self._touched()

    def _touched(self, *_):
        if self.idle:
            GLib.source_remove(self.idle)
        self.idle = GLib.timeout_add_seconds(IDLE_SECONDS, self._expired)
        return False

    def _expired(self):
        self.idle = None
        self.destroy()
        return False

    def _press(self, _):
        typed = self.entry.get_text()
        self._busy(True, "Comprobando…")
        # Asked once the window has repainted: the server takes a few seconds.
        GLib.idle_add(lambda: self.submit(self, typed) and False)

    def _busy(self, busy, message):
        self.entry.set_sensitive(not busy)
        self.action.set_sensitive(not busy)
        self.message.set_text(message)

    def retry(self, message):
        self._busy(False, message)
        self.entry.set_text("")
        self.entry.grab_focus()

    def stop(self, message):
        """Nothing else can be done here: only closing is left."""
        self._busy(True, message)
        self.entry.set_text("")
        if self.image:
            self.image.hide()
        if self.cancel:
            self.cancel.set_label("Cerrar")

    def finish(self, message):
        self.stop(message)
        GLib.timeout_add_seconds(3, self.destroy)


def show(window):
    """Until it is closed, by the person, by time or by a signal."""
    # True keeps the watch in place, so that there is one to remove afterwards.
    closes = lambda: window.destroy() or True  # noqa: E731
    watches = [GLib.unix_signal_add(GLib.PRIORITY_DEFAULT, number, closes) for number in SIGNALS]
    window.show_all()
    Gtk.main()
    for watch in watches:
        GLib.source_remove(watch)
