import { expect, it } from 'vitest';
import { createFailureWindow } from './failure-window.ts';

const MIN = 60_000;

it('counts failures inside the window', () => {
  const w = createFailureWindow(10);
  expect(w.record(0)).toBe(1);
  expect(w.record(MIN)).toBe(2);
  expect(w.record(2 * MIN)).toBe(3);
});

it('forgets failures older than the window', () => {
  const w = createFailureWindow(10);
  w.record(0);
  w.record(MIN);
  expect(w.record(11 * MIN)).toBe(1);
});
