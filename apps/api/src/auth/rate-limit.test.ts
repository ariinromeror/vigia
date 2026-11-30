import { afterEach, beforeEach, expect, it } from 'vitest';
import { buildTestApp, login } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';

let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

it('answers 429 rate_limited on the 11th login in a minute from one IP', async () => {
  for (let i = 0; i < 10; i++) {
    expect((await login(t, { username: 'ghost' })).statusCode).toBe(401);
  }
  const res = await login(t, { username: 'ghost' });
  expect(res.statusCode).toBe(429);
  expect(res.json<{ error: string }>().error).toBe('rate_limited');
});
