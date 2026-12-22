import { ProposalView, RepairView, Scoreboard } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { demoWorld } from './test-support.ts';

const items = (body: unknown) => (body as { items: unknown[] }).items;

describe('repairs routes of the demo', () => {
  it('answer the scoreboard, one proposal, one to repair and three in the history, all valid', async () => {
    const { call } = demoWorld();
    expect(Scoreboard.parse((await call('GET', '/api/repairs/scoreboard')).body)).toEqual({ found: 4, repaired: 3, meanMs: 7_800_000 });
    const proposals = items((await call('GET', '/api/repairs/proposals?status=waiting')).body);
    expect(proposals.map((p) => ProposalView.parse(p).kind)).toEqual(['restart']);
    expect(items((await call('GET', '/api/repairs?section=to-repair')).body).map((r) => RepairView.parse(r).state)).toEqual(['to-repair']);
    expect(items((await call('GET', '/api/repairs?section=history')).body)).toHaveLength(3);
    expect(items((await call('GET', '/api/repairs?section=history')).body).every((r) => RepairView.safeParse(r).success)).toBe(true);
  });

  it('approving needs 6 digits, answers done and saves nothing', async () => {
    const { call } = demoWorld();
    const url = '/api/repairs/proposals/5a1e0c52-3d4b-4f60-9a71-b2c3d4e5f601/approve';
    expect((await call('POST', url, { code: 'x' })).status).toBe(401);
    const done = await call('POST', url, { code: '123456' });
    expect([done.status, (done.body as { status: string }).status]).toEqual([200, 'done']);
    expect(items((await call('GET', '/api/repairs/proposals?status=waiting')).body)).toHaveLength(1);
  });

  it('discarding answers rejected and saves nothing', async () => {
    const { call } = demoWorld();
    const res = await call('POST', '/api/repairs/proposals/5a1e0c52-3d4b-4f60-9a71-b2c3d4e5f601/reject', {});
    expect((res.body as { status: string }).status).toBe('rejected');
    expect(items((await call('GET', '/api/repairs/proposals?status=waiting')).body)).toHaveLength(1);
  });

  it('an unknown section is a 400', async () => {
    const { call } = demoWorld();
    expect((await call('GET', '/api/repairs?section=nope')).status).toBe(400);
  });
});
