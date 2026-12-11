import { expect, it } from 'vitest';
import { nextDelayMs } from './reconnect-delay.ts';

it('reconnect delay grows 1 2 5 10 and stays', () => {
  expect([0, 1, 2, 3, 4, 20].map(nextDelayMs)).toEqual([1000, 2000, 5000, 10000, 10000, 10000]);
});
