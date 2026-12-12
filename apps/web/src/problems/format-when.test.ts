import { describe, expect, it } from 'vitest';
import { formatWhen } from './format-when.ts';

const NOW = new Date(2030, 5, 15, 10, 45);

describe('formatWhen', () => {
  it('says today plus the time for the same day', () => {
    expect(formatWhen(new Date(2030, 5, 15, 9, 5).toISOString(), 'es', true, NOW)).toBe(
      'hoy 09:05',
    );
  });
  it('uses the active language', () => {
    expect(formatWhen(new Date(2030, 5, 15, 9, 5).toISOString(), 'en', true, NOW)).toBe(
      'today 09:05',
    );
  });
  it('shows day and month with the time for older dates', () => {
    expect(formatWhen(new Date(2030, 4, 27, 11, 2).toISOString(), 'es', true, NOW)).toBe(
      '27 may 11:02',
    );
  });
  it('can leave the time out', () => {
    expect(formatWhen(new Date(2030, 4, 27, 11, 2).toISOString(), 'es', false, NOW)).toBe('27 may');
  });
});
