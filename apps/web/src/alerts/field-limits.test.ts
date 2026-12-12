import { ALERT_RULE_IDS, RULES } from '@vigia/shared';
import { expect, it } from 'vitest';
import { checkNumber, LIMITS } from './field-limits.ts';

interface Checker {
  safeParse: (value: unknown) => { success: boolean };
}

it('accepts the edges and rejects one step outside', () => {
  expect(checkNumber('limitPct', '1')).toBeNull();
  expect(checkNumber('limitPct', '100')).toBeNull();
  expect(checkNumber('limitPct', '0')).toEqual({ min: 1, max: 100 });
  expect(checkNumber('limitPct', '101')).toEqual({ min: 1, max: 100 });
  expect(checkNumber('silenceMin', '0')).toBeNull();
});

it('rejects empty text and non-numbers', () => {
  expect(checkNumber('limitC', '')).not.toBeNull();
  expect(checkNumber('limitC', '8x')).not.toBeNull();
  expect(checkNumber('limitC', '8.5')).not.toBeNull();
});

it('matches the limits of the shared rule schemas', () => {
  for (const id of ALERT_RULE_IDS) {
    for (const key of Object.keys(RULES[id].defaults)) {
      const [min, max] = LIMITS[key] ?? [Number.NaN, Number.NaN];
      const schema = (RULES[id].params.shape as Record<string, Checker>)[key];
      expect(schema?.safeParse(min).success, `${id}.${key} min`).toBe(true);
      expect(schema?.safeParse(min - 1).success, `${id}.${key} below`).toBe(false);
      expect(schema?.safeParse(max).success, `${id}.${key} max`).toBe(true);
      expect(schema?.safeParse(max + 1).success, `${id}.${key} above`).toBe(false);
    }
  }
});
