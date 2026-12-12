import { expect, it } from 'vitest';
import { deviceLabel } from './device-label.ts';

it('names an iPhone', () => {
  expect(deviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe('iPhone');
});
it('names Linux', () => {
  expect(deviceLabel('Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101')).toBe('Linux');
});
it('falls back to otro for anything else or nothing', () => {
  expect(deviceLabel('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('otro');
  expect(deviceLabel(null)).toBe('otro');
});
