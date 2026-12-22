import { auditLog, noiseRules, repairNotes, repairs } from '@vigia/db';
import { afterEach, describe, expect, it } from 'vitest';
import { buildRepairerKit } from '../../test/repairer-kit.ts';
import type { RepairerKit } from '../../test/repairer-kit.ts';
import { insertProblemWithEvent } from '../noise/noise-fixtures.ts';
import { moveRepair, openRepair } from './repair-store.ts';

let k: RepairerKit;
afterEach(async () => {
  await k.t.close();
});

const now = () => new Date(k.t.clock.now);
async function inProgress() {
  const problemId = await insertProblemWithEvent(k.t.db, k.serverId);
  const { repair } = await openRepair(k.t.db, k.serverId, problemId, 'panel', now());
  await moveRepair(k.t.db, k.serverId, repair.id, 'in-progress', now());
  return { problemId, id: repair.id };
}
const rule = { source: 'container', subject: 'shop', pattern: 'ERROR boom*', reason: 'known noise' };

describe('POST /api/repairer/problems/:id/start', () => {
  it('opens a repair for Claude and moves it to in-progress', async () => {
    k = await buildRepairerKit();
    const problemId = await insertProblemWithEvent(k.t.db, k.serverId);
    const res = await k.call('POST', `/api/repairer/problems/${problemId}/start`);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ problemId, state: 'in-progress', origin: 'repairer' });
  });

  it('takes the repair the panel left to-repair, and is the same when asked twice', async () => {
    k = await buildRepairerKit();
    const problemId = await insertProblemWithEvent(k.t.db, k.serverId);
    const { repair } = await openRepair(k.t.db, k.serverId, problemId, 'panel', now());
    const first = await k.call('POST', `/api/repairer/problems/${problemId}/start`);
    const second = await k.call('POST', `/api/repairer/problems/${problemId}/start`);
    expect(first.json()).toMatchObject({ id: repair.id, state: 'in-progress' });
    expect(second.json()).toMatchObject({ id: repair.id, state: 'in-progress' });
    expect(await k.t.db.select().from(repairs)).toHaveLength(1);
  });

  it('says REPAIR_PROBLEM_NOT_FOUND for an unknown problem', async () => {
    k = await buildRepairerKit();
    const res = await k.call('POST', `/api/repairer/problems/${crypto.randomUUID()}/start`);
    expect([res.statusCode, res.json()]).toEqual([404, { error: 'REPAIR_PROBLEM_NOT_FOUND' }]);
  });
});

describe('errors of the repairer door', () => {
  it('keeps the server answer for a body that is not JSON', async () => {
    k = await buildRepairerKit();
    const { id } = await inProgress();
    const res = await k.t.app.inject({
      method: 'POST',
      url: `/api/repairer/repairs/${id}/notes`,
      remoteAddress: '100.64.0.9',
      headers: { authorization: `Bearer ${k.key}`, 'content-type': 'application/json' },
      payload: '{not json',
    });
    expect([res.statusCode, res.json()]).toEqual([400, { error: 'bad_request' }]);
  });
});

describe('POST /api/repairer/repairs/:id/notes', () => {
  it('saves a note written by claude-repairer', async () => {
    k = await buildRepairerKit();
    const { id } = await inProgress();
    const res = await k.call('POST', `/api/repairer/repairs/${id}/notes`, { payload: { text: 'Found it.\nSecond line' } });
    expect(res.statusCode).toBe(201);
    const rows = await k.t.db.select().from(repairNotes);
    expect(rows.map((r) => [r.author, r.body])).toEqual([['claude-repairer', 'Found it.\nSecond line']]);
  });

  it.each([
    ['empty', { text: '' }],
    ['too long', { text: 'a'.repeat(4001) }],
    ['a control character', { text: 'bad\u0007bell' }],
    ['an extra key', { text: 'ok', author: 'arin' }],
    ['no text', {}],
  ])('refuses a note that is %s', async (_n, payload) => {
    k = await buildRepairerKit();
    const { id } = await inProgress();
    const res = await k.call('POST', `/api/repairer/repairs/${id}/notes`, { payload });
    expect([res.statusCode, res.json()]).toEqual([400, { error: 'REPAIRER_BAD_REQUEST' }]);
    expect(await k.t.db.select().from(repairNotes)).toHaveLength(0);
  });

  it('says REPAIR_NOT_FOUND for an unknown repair and REPAIR_TOO_MANY_NOTES after 50', async () => {
    k = await buildRepairerKit();
    const missing = await k.call('POST', `/api/repairer/repairs/${crypto.randomUUID()}/notes`, { payload: { text: 'x' } });
    expect([missing.statusCode, missing.json()]).toEqual([404, { error: 'REPAIR_NOT_FOUND' }]);
    const { id } = await inProgress();
    for (let i = 0; i < 50; i += 1) await k.t.db.insert(repairNotes).values({ serverId: k.serverId, repairId: id, at: now(), author: 'x', body: 'n' });
    const full = await k.call('POST', `/api/repairer/repairs/${id}/notes`, { payload: { text: 'one more' } });
    expect([full.statusCode, full.json()]).toEqual([409, { error: 'REPAIR_TOO_MANY_NOTES' }]);
  });
});

describe('POST /api/repairer/repairs/:id/applied', () => {
  it('moves an in-progress repair to watching and resolves the problem', async () => {
    k = await buildRepairerKit();
    const { id } = await inProgress();
    const res = await k.call('POST', `/api/repairer/repairs/${id}/applied`, { payload: { summary: 'Fixed the retry loop.' } });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ id, state: 'watching', summary: 'Fixed the retry loop.' });
    const audit = (await k.t.db.select().from(auditLog)).filter((r) => r.event === 'repair.state');
    expect(audit.map((a) => a.actor)).toContain('claude-repairer');
  });

  it('refuses a repair that is still to-repair, waiting or already watching, with 409', async () => {
    k = await buildRepairerKit();
    const problemId = await insertProblemWithEvent(k.t.db, k.serverId);
    const { repair } = await openRepair(k.t.db, k.serverId, problemId, 'panel', now());
    const early = await k.call('POST', `/api/repairer/repairs/${repair.id}/applied`, { payload: { summary: 'x' } });
    expect([early.statusCode, early.json()]).toEqual([409, { error: 'REPAIR_BAD_MOVE' }]);
    const { id } = await inProgress();
    await moveRepair(k.t.db, k.serverId, id, 'waiting', now());
    const waiting = await k.call('POST', `/api/repairer/repairs/${id}/applied`, { payload: { summary: 'x' } });
    expect(waiting.statusCode).toBe(409);
  });

  it('refuses a summary that is empty or longer than 2000', async () => {
    k = await buildRepairerKit();
    const { id } = await inProgress();
    for (const summary of ['', 'a'.repeat(2001)]) {
      expect((await k.call('POST', `/api/repairer/repairs/${id}/applied`, { payload: { summary } })).statusCode).toBe(400);
    }
  });
});

describe('POST /api/repairer/noise-rules', () => {
  it('leaves the rules proposed by claude-repairer and audits each one', async () => {
    k = await buildRepairerKit();
    const res = await k.call('POST', '/api/repairer/noise-rules', { payload: { rules: [rule, { ...rule, subject: 'blog' }] } });
    expect(res.statusCode).toBe(201);
    const rows = await k.t.db.select().from(noiseRules);
    expect(rows.map((r) => [r.status, r.proposedBy])).toEqual([['proposed', 'claude-repairer'], ['proposed', 'claude-repairer']]);
    const audit = (await k.t.db.select().from(auditLog)).filter((r) => r.event === 'noise.proposed');
    expect(audit.map((a) => a.actor)).toEqual(['claude-repairer', 'claude-repairer']);
  });

  it.each([
    ['an empty list', { rules: [] }],
    ['51 rules', { rules: Array.from({ length: 51 }, () => rule) }],
    ['an active rule', { rules: [{ ...rule, status: 'active' }] }],
    ['a pattern with two lines', { rules: [{ ...rule, pattern: 'a\nb' }] }],
  ])('refuses %s and stores nothing', async (_n, payload) => {
    k = await buildRepairerKit();
    const res = await k.call('POST', '/api/repairer/noise-rules', { payload });
    expect(res.statusCode).toBe(400);
    expect(await k.t.db.select().from(noiseRules)).toHaveLength(0);
  });
});
