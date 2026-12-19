import { VisitReply } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { demoWorld, TEST_NOW } from './test-support.ts';

describe('visit route', () => {
  it('answers with a recap that passes its shared schema and ends now', async () => {
    const { call } = demoWorld();
    const reply = await call('POST', '/api/visit');
    expect(reply.status).toBe(200);
    const { recap } = VisitReply.parse(reply.body);
    expect(recap).not.toBeNull();
    expect(Date.parse(recap?.to ?? '')).toBe(TEST_NOW);
  });
});
