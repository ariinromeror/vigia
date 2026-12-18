import { expect, it } from 'vitest';
import { headline } from './headline.ts';

it('uses the first line', () => {
  expect(headline('  connection refused  \n  at connect (net.js:1)')).toBe('connection refused');
});

it('python traceback uses its last line', () => {
  const msg =
    'Traceback (most recent call last):\n  File "x.py", line 3, in <module>\nValueError: bad value 42';
  expect(headline(msg)).toBe('ValueError: bad value 42');
});
