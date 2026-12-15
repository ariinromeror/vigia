import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { SERIES_COLORS } from './time-chart-options.ts';

// A colour without its token draws an invisible line: nothing else fails.
it('every series colour has its token in both themes', () => {
  const tokens = readFileSync(new URL('../../../../design/tokens.css', import.meta.url), 'utf8');
  for (const color of SERIES_COLORS) {
    const uses = tokens.split('\n').filter((line) => line.trim().startsWith(`--color-${color}:`));
    expect(uses.length, color).toBeGreaterThanOrEqual(2);
  }
});
