import { BackupsOverviewSchema } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { demoWorld } from './test-support.ts';

describe('backups route', () => {
  it('the overview is the healthy story and passes its shared schema', async () => {
    const { call } = demoWorld();
    const reply = await call('GET', '/api/backups');
    const overview = BackupsOverviewSchema.parse(reply.body);
    expect(overview.lastRun?.status).toBe('ok');
    expect(overview.history.length).toBeGreaterThan(0);
  });
});
