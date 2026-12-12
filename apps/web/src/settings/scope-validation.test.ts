import { expect, it } from 'vitest';
import { validateScope } from './scope-validation.ts';

it('accepts a listed scope', () => {
  expect(validateScope('nube', ['all', 'nube'])).toBeNull();
});

it('asks to pick an app when the scope is not listed', () => {
  expect(validateScope('gone', ['all', 'nube'])).toBe('pickApp');
  expect(validateScope('', ['all'])).toBe('pickApp');
});
