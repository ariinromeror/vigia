import { auditLog, repairProposals, repairs } from '@vigia/db';
import type { ProposalView } from '@vigia/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { ORIGIN, login, sessionCookie } from '../../../test/app.ts';
import { buildRepairerKit } from '../../../test/repairer-kit.ts';
import type { RepairerKit } from '../../../test/repairer-kit.ts';
import { codeAt } from '../../../test/user.ts';
import { startFakeGatekeeper } from '../../gatekeeper-client/fake-gatekeeper.ts';
import type { FakeGatekeeper } from '../../gatekeeper-client/fake-gatekeeper.ts';
import { insertProblemWithEvent } from '../../noise/noise-fixtures.ts';
import { moveRepair, openRepair } from '../repair-store.ts';
import { appInfo } from './proposal-fixtures.ts';

let k: RepairerKit;
let gk: FakeGatekeeper;
const calls: string[] = [];
afterEach(async () => {
  calls.length = 0;
  await k.t.close();
  await gk.close();
});

async function start() {
  gk = await startFakeGatekeeper((req, res, body) => {
    calls.push(`${req.url ?? ''}:${body}`);
    res.writeHead(200, { 'content-type': 'application/json' });
    const data = req.url?.endsWith('/listApps') ? [appInfo('shop')] : { ok: true };
    res.end(JSON.stringify({ ok: true, data }));
  });
  k = await buildRepairerKit({ VIGIA_GATEKEEPER_URL: gk.url, VIGIA_GATEKEEPER_SECRET: gk.secret.toString('base64') });
  const problemId = await insertProblemWithEvent(k.t.db, k.serverId);
  const { repair } = await openRepair(k.t.db, k.serverId, problemId, 'repairer', new Date(k.t.clock.now));
  await moveRepair(k.t.db, k.serverId, repair.id, 'in-progress', new Date(k.t.clock.now));
  const res = await login(k.t);
  const cookie = sessionCookie(res);
  const csrf = res.json<{ csrfToken: string }>().csrfToken;
  /** Each call moves the clock one TOTP step, so every code is fresh. */
  const session = (method: 'GET' | 'POST', url: string, payload?: object, withCode = false) => {
    k.t.clock.now += 30_000;
    const body = withCode ? { ...payload, code: codeAt(k.t.secret, k.t.clock.now) } : payload;
    return k.t.app.inject({ method, url, headers: { origin: ORIGIN, cookie, 'x-csrf-token': csrf }, ...(body ? { payload: body } : {}) });
  };
  return { repairId: repair.id, session };
}
const propose = (repairId: string, payload: unknown) => k.call('POST', `/api/repairer/repairs/${repairId}/proposals`, { payload });
const restart = { kind: 'restart', app: 'shop', reason: 'It hung' };

describe('POST /api/repairer/repairs/:id/proposals (the key)', () => {
  it('saves a waiting proposal and answers 201', async () => {
    const { repairId } = await start();
    const res = await propose(repairId, restart);
    expect(res.statusCode).toBe(201);
    expect(res.json<ProposalView>()).toMatchObject({ kind: 'restart', app: 'shop', status: 'waiting' });
    expect(calls.filter((c) => !c.includes('listApps'))).toEqual([]);
  });

  it('refuses something outside the list, with a 400 and no proposal', async () => {
    const { repairId } = await start();
    for (const payload of [{ kind: 'shell', reason: 'r' }, { kind: 'restart', reason: 'r' }, { kind: 'backup', app: 'shop', reason: 'r' }]) {
      const res = await propose(repairId, payload);
      expect([res.statusCode, res.json()]).toEqual([400, { error: 'REPAIRER_BAD_REQUEST' }]);
    }
    expect(await k.t.db.select().from(repairProposals)).toHaveLength(0);
  });

  it('answers with the name of the refusal for a panel piece or an unknown app', async () => {
    const { repairId } = await start();
    const panel = await propose(repairId, { ...restart, app: 'vigia-api-1' });
    expect([panel.statusCode, panel.json()]).toEqual([403, { error: 'REPAIR_NOT_ALLOWED' }]);
    const ghost = await propose(repairId, { ...restart, app: 'ghost' });
    expect([ghost.statusCode, ghost.json()]).toEqual([404, { error: 'REPAIR_APP_NOT_FOUND' }]);
  });

  it('a second proposal while one waits is REPAIR_BAD_MOVE', async () => {
    const { repairId } = await start();
    await propose(repairId, restart);
    const res = await propose(repairId, restart);
    expect([res.statusCode, res.json()]).toEqual([409, { error: 'REPAIR_BAD_MOVE' }]);
  });

  it('the key cannot approve or reject: those routes want a session', async () => {
    const { repairId } = await start();
    const { id } = (await propose(repairId, restart)).json<ProposalView>();
    for (const url of [`/api/repairs/proposals/${id}/approve`, `/api/repairs/proposals/${id}/reject`]) {
      const res = await k.call('POST', url, { payload: { code: '123456' }, headers: { origin: ORIGIN } });
      expect([url, res.statusCode]).toEqual([url, 401]);
    }
    expect((await k.t.db.select().from(repairProposals))[0]?.status).toBe('waiting');
    expect(calls.filter((c) => c.includes('restartApp'))).toEqual([]);
  });
});

describe('session routes of the repairs', () => {
  it('list the repairs by section and the proposals by status', async () => {
    const { repairId, session } = await start();
    await propose(repairId, restart);
    const waiting = await session('GET', '/api/repairs?section=waiting');
    expect(waiting.json<{ items: { id: string }[] }>().items.map((r) => r.id)).toEqual([repairId]);
    const list = await session('GET', '/api/repairs/proposals?status=waiting');
    expect(list.json<{ items: ProposalView[] }>().items).toHaveLength(1);
    expect((await session('GET', '/api/repairs?section=nope')).statusCode).toBe(400);
  });

  it('approve with a good code restarts the app once and the repair goes to watching', async () => {
    const { repairId, session } = await start();
    const { id } = (await propose(repairId, restart)).json<ProposalView>();
    const res = await session('POST', `/api/repairs/proposals/${id}/approve`, {}, true);
    expect([res.statusCode, res.json<ProposalView>().status]).toEqual([200, 'done']);
    expect(calls.filter((c) => c.includes('restartApp'))).toHaveLength(1);
    expect((await k.t.db.select().from(repairs))[0]?.state).toBe('watching');
    const [line] = (await k.t.db.select().from(auditLog)).filter((a) => a.event === 'repair.approved');
    expect(line?.actor).toBe('arin');
  });

  it('a wrong code is 401 with its name and the proposal keeps waiting', async () => {
    const { repairId, session } = await start();
    const { id } = (await propose(repairId, restart)).json<ProposalView>();
    const res = await session('POST', `/api/repairs/proposals/${id}/approve`, { code: '000000' });
    expect([res.statusCode, res.json()]).toEqual([401, { error: 'ACTION_CODE_INVALID' }]);
    expect((await k.t.db.select().from(repairProposals))[0]?.status).toBe('waiting');
  });

  it('a body with no code is 400', async () => {
    const { repairId, session } = await start();
    const { id } = (await propose(repairId, restart)).json<ProposalView>();
    const res = await session('POST', `/api/repairs/proposals/${id}/approve`, {});
    expect([res.statusCode, res.json()]).toEqual([400, { error: 'REPAIR_BAD_REQUEST' }]);
  });

  it('reject needs no code and sends the repair back to in-progress', async () => {
    const { repairId, session } = await start();
    const { id } = (await propose(repairId, restart)).json<ProposalView>();
    const res = await session('POST', `/api/repairs/proposals/${id}/reject`, {});
    expect([res.statusCode, res.json<ProposalView>().status]).toEqual([200, 'rejected']);
    expect((await k.t.db.select().from(repairs))[0]?.state).toBe('in-progress');
  });

  it('a gatekeeper that fails answers 502 REPAIR_FAILED with the reason', async () => {
    const { repairId, session } = await start();
    const { id } = (await propose(repairId, restart)).json<ProposalView>();
    await gk.close();
    gk = await startFakeGatekeeper((_req, res) => {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: { code: 'GK_DOCKER', message: 'x' } }));
    });
    Object.assign(k.t.config, { gatekeeperUrl: gk.url, gatekeeperSecret: gk.secret });
    const res = await session('POST', `/api/repairs/proposals/${id}/approve`, {}, true);
    expect([res.statusCode, res.json()]).toEqual([502, { error: 'REPAIR_FAILED', reason: 'gatekeeper' }]);
  });
});
