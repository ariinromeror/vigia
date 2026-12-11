import { expect, it } from 'vitest';
import { formatGb } from './format-bytes.ts';

const GB = 1024 ** 3;

it('format bytes uses decimal comma in spanish', () => {
  expect(formatGb(3.8 * GB, 'es')).toBe('3,8');
});
it('format bytes uses decimal point in english', () => {
  expect(formatGb(3.8 * GB, 'en')).toBe('3.8');
});
