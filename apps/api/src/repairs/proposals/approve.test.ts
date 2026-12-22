import { alertOutbox, auditLog, problems, repairProposals, repairs, timelineEvents } from '@vigia/db';
import { PROPOSAL_TTL_MS } from '@vigia/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { codeAt } from '../../../test/user.ts';
import { approveProposal } from './approve.ts';
import { rejectProposal } from './reject.ts';
import { appInfo, buildProposalKit } from './proposal-fixtures.ts';
import type { ProposalKit } from './proposal-fixtures.ts';
import { proposeRepair } from './propose.ts';

let kit: ProposalKit;
afterEach(async () => {
  await kit.close();
});

const input = (proposalId: string, code: string) => ({ proposalId, user: 'arin', userId: kit.userId, device: 'Linux', code });
const good = (offsetMs = 0) => codeAt(kit.secret, kit.clock.now + offsetMs);
const codeOf = async (p: Promise<unknown>): Promise<unknown> => ((await p.catch((e: unknown) => e)) as { code: string }).code;
const events = async () => (await kit.db.select().from(auditLog)).map((r) => `${r.event}:${r.result}`);
const state = async () => (await kit.db.select().from(repairs))[0]?.state;
const problemStatus = async () => (await kit.db.select().from(problems))[0]?.status;

async function proposed(kind: 'restart' | 'stop' = 'restart') {
  kit = await buildProposalKit();
  const view = await proposeRepair(kit.proposalDeps, kit.repairId, { kind, app: 'shop', reason: 'It hung' });
  return view.id;
}

describe('approveProposal', () => {
  it('with a good code asks the gatekeeper once, and the repair goes to watching', async () => {
    const id = await proposed();
    const view = await approveProposal(kit.proposalDeps, input(id, good()));
    expect(view.status).toBe('done');
    expect(kit.calls).toEqual(['/v1/ops/restartApp:{"name":"shop"}']);
    expect(await state()).toBe('watching');
    expect(await problemStatus()).toBe('resolved');
    const [repair] = await kit.db.select().from(repairs);
    expect(repair?.summary).toContain('shop');
  });

  it('audits proposed, approved and done, and leaves a timeline line', async () => {
    const id = await proposed();
    await approveProposal(kit.proposalDeps, input(id, good()));
    const list = await events();
    expect(list.filter((e) => e.startsWith('repair.'))).toEqual([
      'repair.state:ok', 'repair.state:ok', 'repair.proposed:ok', 'repair.approved:pending', 'repair.state:ok', 'repair.done:ok',
    ]);
    const [line] = (await kit.db.select().from(timelineEvents)).filter((t) => t.kind === 'action');
    expect(line?.subject).toBe('restart shop');
  });

  it('two approvals at once run once', async () => {
    const id = await proposed();
    kit.proposalDeps.verifyCode = () => Promise.resolve('ok');
    const results = await Promise.allSettled([
      approveProposal(kit.proposalDeps, input(id, '111111')),
      approveProposal(kit.proposalDeps, input(id, '222222')),
    ]);
    expect(kit.calls).toHaveLength(1);
    const done = results.filter((r) => r.status === 'fulfilled');
    const lost = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    expect(done).toHaveLength(1);
    expect(lost.map((r) => (r.reason as { code: string }).code)).toEqual(['REPAIR_PROPOSAL_TAKEN']);
  });

  it('a wrong code does not call the gatekeeper and the proposal keeps waiting', async () => {
    const id = await proposed();
    expect(await codeOf(approveProposal(kit.proposalDeps, input(id, '000000')))).toBe('ACTION_CODE_INVALID');
    expect(kit.calls).toEqual([]);
    expect((await kit.db.select().from(repairProposals))[0]?.status).toBe('waiting');
    expect(await state()).toBe('waiting');
    expect(await events()).toContain('action.code-rejected:rejected');
  });

  it('the same code twice runs it once', async () => {
    const id = await proposed();
    const code = good();
    await approveProposal(kit.proposalDeps, input(id, code));
    expect(await codeOf(approveProposal(kit.proposalDeps, input(id, code)))).toBe('ACTION_CODE_USED');
    expect(kit.calls).toHaveLength(1);
  });

  it('five wrong codes lock approving, as with the actions', async () => {
    const id = await proposed();
    for (let i = 0; i < 5; i += 1) expect(await codeOf(approveProposal(kit.proposalDeps, input(id, '000000')))).toBe('ACTION_CODE_INVALID');
    expect(await codeOf(approveProposal(kit.proposalDeps, input(id, good())))).toBe('ACTION_CODE_LOCKED');
    expect(await events()).toContain('action.code-locked:rejected');
    expect(await kit.db.select().from(alertOutbox)).toHaveLength(2);
    expect(kit.calls).toEqual([]);
  });

  it('after 24 hours it has expired: no gatekeeper call', async () => {
    const id = await proposed();
    kit.clock.now += PROPOSAL_TTL_MS + 1000;
    expect(await codeOf(approveProposal(kit.proposalDeps, input(id, good())))).toBe('REPAIR_PROPOSAL_EXPIRED');
    expect(kit.calls).toEqual([]);
  });

  it('just before 24 hours it still runs', async () => {
    const id = await proposed();
    kit.clock.now += PROPOSAL_TTL_MS - 1000;
    expect((await approveProposal(kit.proposalDeps, input(id, good()))).status).toBe('done');
  });

  it('if the app changed, it is stale: the repair goes back to in-progress and nothing runs', async () => {
    const id = await proposed();
    kit.apps.list = [appInfo('shop', { state: 'exited' })];
    expect(await codeOf(approveProposal(kit.proposalDeps, input(id, good())))).toBe('REPAIR_PROPOSAL_STALE');
    expect(kit.calls).toEqual([]);
    expect((await kit.db.select().from(repairProposals))[0]?.status).toBe('stale');
    expect(await state()).toBe('in-progress');
  });

  it('if the gatekeeper fails, the proposal and the repair fail and the problem stays open', async () => {
    kit = await buildProposalKit((_req, res) => {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: { code: 'GK_DOCKER', message: 'x' } }));
    });
    const view = await proposeRepair(kit.proposalDeps, kit.repairId, { kind: 'restart', app: 'shop', reason: 'r' });
    const err = (await approveProposal(kit.proposalDeps, input(view.id, good())).catch((e: unknown) => e)) as { code: string; extra: Record<string, string> };
    expect([err.code, err.extra]).toEqual(['REPAIR_FAILED', { reason: 'gatekeeper' }]);
    const [proposal] = await kit.db.select().from(repairProposals);
    expect([proposal?.status, proposal?.resultReason]).toEqual(['failed', 'gatekeeper']);
    const [repair] = await kit.db.select().from(repairs);
    expect([repair?.state, repair?.failReason]).toEqual(['failed', 'gatekeeper']);
    expect(await problemStatus()).toBe('open');
    expect(await events()).toContain('repair.failed:failed');
  });

  it('does not run when the audit line of the approval cannot be written, and the proposal waits again', async () => {
    const id = await proposed();
    await kit.db.execute((await import('drizzle-orm')).sql`alter table audit_log rename to audit_log_gone`);
    expect(await codeOf(approveProposal(kit.proposalDeps, input(id, good())))).toBe('AUDIT_WRITE_FAILED');
    expect(kit.calls).toEqual([]);
    expect((await kit.db.select().from(repairProposals))[0]?.status).toBe('waiting');
  });

  it('an unknown proposal is REPAIR_PROPOSAL_NOT_FOUND', async () => {
    await proposed();
    expect(await codeOf(approveProposal(kit.proposalDeps, input(crypto.randomUUID(), good())))).toBe('REPAIR_PROPOSAL_NOT_FOUND');
  });
});

describe('rejectProposal', () => {
  it('rejects, sends the repair back to in-progress and audits it', async () => {
    const id = await proposed();
    const view = await rejectProposal(kit.proposalDeps, { proposalId: id, user: 'arin' });
    expect(view.status).toBe('rejected');
    expect(await state()).toBe('in-progress');
    expect(await events()).toContain('repair.rejected:ok');
    expect(kit.calls).toEqual([]);
  });

  it('if the repair cannot move, the proposal goes back to waiting', async () => {
    const id = await proposed();
    await kit.db.update(repairs).set({ state: 'failed' });
    expect(await codeOf(rejectProposal(kit.proposalDeps, { proposalId: id, user: 'arin' }))).toBe('REPAIR_BAD_MOVE');
    expect((await kit.db.select().from(repairProposals))[0]?.status).toBe('waiting');
  });

  it('a rejected proposal cannot then be approved', async () => {
    const id = await proposed();
    await rejectProposal(kit.proposalDeps, { proposalId: id, user: 'arin' });
    expect(await codeOf(approveProposal(kit.proposalDeps, input(id, good())))).toBe('REPAIR_PROPOSAL_TAKEN');
    expect(kit.calls).toEqual([]);
  });

  it('a second rejection is REPAIR_PROPOSAL_TAKEN', async () => {
    const id = await proposed();
    await rejectProposal(kit.proposalDeps, { proposalId: id, user: 'arin' });
    expect(await codeOf(rejectProposal(kit.proposalDeps, { proposalId: id, user: 'arin' }))).toBe('REPAIR_PROPOSAL_TAKEN');
  });
});
