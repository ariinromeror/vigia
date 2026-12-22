import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { POOL_MAX } from './pool-limits.ts';

const compose = readFileSync(new URL('../../../infra/compose/docker-compose.yml', import.meta.url), 'utf8');
// PostgreSQL keeps these for the superuser; the api and backup roles cannot use them.
const SUPERUSER_RESERVED = 3;
const PG_DUMP = 1;

describe('POOL_MAX', () => {
  it('fits every process in the database connection limit, even during a backup and a command', () => {
    const limit = Number(/max_connections=(\d+)/.exec(compose)?.[1]);
    const alwaysOn = POOL_MAX.api + POOL_MAX.worker + POOL_MAX.jobs;
    const backup = POOL_MAX.tool + PG_DUMP;
    const command = POOL_MAX.tool;
    expect(alwaysOn + backup + command).toBeLessThanOrEqual(limit - SUPERUSER_RESERVED);
  });
});
