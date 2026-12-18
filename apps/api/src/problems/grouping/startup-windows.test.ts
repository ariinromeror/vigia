import { describe, expect, it } from 'vitest';
import {
  inStartupWindow,
  NO_STARTUP,
  STARTUP_AFTER_MS,
  STARTUP_BEFORE_MS,
  startupAnchorsNow,
} from './startup-windows.ts';

const BOOT = Date.parse('2026-12-01T08:00:00.000Z');
const START = Date.parse('2026-12-11T10:00:00.000Z');
const anchors = { bootAt: new Date(BOOT), vigiaStartAt: new Date(START) };

describe('inStartupWindow', () => {
  it.each([
    ['boot', BOOT],
    ['Vigía start', START],
  ])('includes both ends around the %s', (_name, anchor) => {
    expect(inStartupWindow(anchors, new Date(anchor - STARTUP_BEFORE_MS))).toBe(true);
    expect(inStartupWindow(anchors, new Date(anchor + STARTUP_AFTER_MS))).toBe(true);
    expect(inStartupWindow(anchors, new Date(anchor - STARTUP_BEFORE_MS - 1))).toBe(false);
    expect(inStartupWindow(anchors, new Date(anchor + STARTUP_AFTER_MS + 1))).toBe(false);
  });

  it('is five minutes on each side', () => {
    expect([STARTUP_BEFORE_MS, STARTUP_AFTER_MS]).toEqual([300_000, 300_000]);
  });

  it('NO_STARTUP holds no date of 2026', () => {
    for (const at of ['2026-01-01T00:00:00.000Z', '2026-12-31T23:59:59.999Z'])
      expect(inStartupWindow(NO_STARTUP, new Date(at))).toBe(false);
  });
});

it('startupAnchorsNow takes the host uptime for the boot and now for the Vigía start', () => {
  expect(startupAnchorsNow(1_000_000, 100)).toEqual({
    bootAt: new Date(900_000),
    vigiaStartAt: new Date(1_000_000),
  });
});
