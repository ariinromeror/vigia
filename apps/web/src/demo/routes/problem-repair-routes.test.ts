import { RepairView } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { DEMO_PROBLEM_IDS } from '../data/problems.ts';
import { demoWorld } from './test-support.ts';

const [MEMORY_ID, , SSH_ID, MAIL_ID, SHOP_ID] = DEMO_PROBLEM_IDS;
type Body = { repair: unknown; repo: string | null };

describe('problem repair routes of the demo', () => {
  it('say what is already on the Reparador list for a problem, with a valid repair', async () => {
    const { call } = demoWorld();
    const res = await call('GET', `/api/problems/${SHOP_ID}/repair`);
    expect(res.status).toBe(200);
    expect(RepairView.parse((res.body as Body).repair).state).toBe('to-repair');
  });

  it('say that the problem of the waiting proposal is waiting for the yes', async () => {
    const { call } = demoWorld();
    const repair = RepairView.parse(((await call('GET', `/api/problems/${MAIL_ID}/repair`)).body as Body).repair);
    const proposals = (await call('GET', '/api/repairs/proposals?status=waiting')).body as { items: { repairId: string }[] };
    expect([repair.state, repair.id]).toEqual(['waiting', proposals.items[0]?.repairId]);
  });

  it('answer null when nothing is on the list, and no repository for a problem with no app', async () => {
    const { call } = demoWorld();
    const bare = (await call('GET', `/api/problems/${SSH_ID}/repair`)).body as Body;
    expect(bare).toEqual({ repair: null, repo: null });
    const withApp = (await call('GET', `/api/problems/${MEMORY_ID}/repair`)).body as Body;
    expect(withApp.repo).toMatch(/^[\w.-]+\/[\w.-]+$/);
  });

  it('answer 404 for a problem the demo does not have', async () => {
    const { call } = demoWorld();
    const res = await call('GET', '/api/problems/00000000-0000-4000-8000-0000000000ff/repair');
    expect([res.status, res.body]).toEqual([404, { error: 'REPAIR_PROBLEM_NOT_FOUND' }]);
  });

  it('«Dejar para reparar» answers a repair in to-repair and saves nothing', async () => {
    const { call } = demoWorld();
    const res = await call('POST', `/api/problems/${SSH_ID}/repair`, {});
    expect(res.status).toBe(201);
    expect(RepairView.parse(res.body)).toMatchObject({ state: 'to-repair', problemId: SSH_ID, origin: 'panel' });
    expect(((await call('GET', `/api/problems/${SSH_ID}/repair`)).body as Body).repair).toBeNull();
  });
});
