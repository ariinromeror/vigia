import { expect, it } from 'vitest';
import { formatDuration } from './duration-format.ts';

const MIN = 60_000;

it('under a minute reads as less than one minute', () => {
  expect(formatDuration(20_000)).toBe('<1 min');
});

it('minutes are short', () => {
  expect(formatDuration(2 * MIN)).toBe('2 min');
  expect(formatDuration(40 * MIN)).toBe('40 min');
});

it('hours keep the minutes only when there are some', () => {
  expect(formatDuration(65 * MIN)).toBe('1 h 5 min');
  expect(formatDuration(120 * MIN)).toBe('2 h');
});

it('days keep the hours only when there are some', () => {
  expect(formatDuration(26 * 60 * MIN)).toBe('1 d 2 h');
  expect(formatDuration(48 * 60 * MIN)).toBe('2 d');
});
