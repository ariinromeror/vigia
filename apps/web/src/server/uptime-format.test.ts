import { expect, it } from 'vitest';
import { formatUptime } from './uptime-format.ts';

const HOUR = 3600;
const DAY = 24 * HOUR;

it('uptime format shows days then hours', () => {
  expect(formatUptime(21 * DAY + 5 * HOUR)).toEqual({ unit: 'days', count: 21 });
  expect(formatUptime(5 * HOUR + 59)).toEqual({ unit: 'hours', count: 5 });
  expect(formatUptime(90)).toEqual({ unit: 'minutes', count: 1 });
});
