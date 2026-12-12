import { expect, it } from 'vitest';
import { createCodeLock } from './code-lock.ts';

const MIN = 60_000;

it('four failures do not lock, the fifth does', () => {
  const lock = createCodeLock();
  for (let i = 0; i < 4; i += 1) expect(lock.recordFailure('u1', i * MIN)).toBe(false);
  expect(lock.isLocked('u1', 4 * MIN)).toBe(false);
  expect(lock.recordFailure('u1', 4 * MIN)).toBe(true);
  expect(lock.isLocked('u1', 4 * MIN + 1)).toBe(true);
});

it('the lock ends after 15 minutes', () => {
  const lock = createCodeLock();
  for (let i = 0; i < 5; i += 1) lock.recordFailure('u1', 0);
  expect(lock.isLocked('u1', 14 * MIN)).toBe(true);
  expect(lock.isLocked('u1', 15 * MIN)).toBe(false);
});

it('failures older than 10 minutes do not count', () => {
  const lock = createCodeLock();
  for (let i = 0; i < 4; i += 1) lock.recordFailure('u1', 0);
  expect(lock.recordFailure('u1', 11 * MIN)).toBe(false);
});

it('each user has their own count', () => {
  const lock = createCodeLock();
  for (let i = 0; i < 5; i += 1) lock.recordFailure('u1', 0);
  expect(lock.isLocked('u2', 1)).toBe(false);
});
