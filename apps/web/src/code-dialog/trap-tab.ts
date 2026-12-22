import type { KeyboardEvent } from 'react';

const FOCUSABLE = 'input:not([disabled]), button:not([disabled]), a[href], select:not([disabled]), textarea:not([disabled])';

/** Keeps Tab and Shift+Tab inside a dialog: from the last control it goes to the first, and back. */
export function trapTab(event: KeyboardEvent<HTMLElement>): void {
  if (event.key !== 'Tab') return;
  const controls = [...event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (!first || !last) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
