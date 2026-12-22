import { describe, it, expect, vi } from 'vitest';
import { POOL_MAX } from '@vigia/db';
import { startBoss } from './boss.ts';

const given: unknown[] = [];
vi.mock('pg-boss', () => ({
  PgBoss: class {
    constructor(options: unknown) {
      given.push(options);
    }
    on = vi.fn();
    start = vi.fn();
    createQueue = vi.fn();
    schedule = vi.fn();
  },
}));

describe('startBoss', () => {
  it('limits the connections pg-boss may open', async () => {
    const url = 'postgres://user@db:5432/vigia';
    await startBoss(url);
    expect(given).toEqual([{ connectionString: url, max: POOL_MAX.jobs }]);
  });
});
