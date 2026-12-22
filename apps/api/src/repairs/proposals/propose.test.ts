import { alertOutbox, auditLog, repairProposals, repairs } from '@vigia/db';
import { afterEach, describe, expect, it } from 'vitest';
import { buildProposalKit } from './proposal-fixtures.ts';
import type { ProposalKit } from './proposal-fixtures.ts';
import { proposeRepair } from './propose.ts';

let kit: ProposalKit;
afterEach(async () => {
  await kit.close();
});

const restart = { kind: 'restart', app: 'shop', reason: 'It hung' } as const;
const codeOf = async (p: Promise<unknown>): Promise<unknown> => ((await p.catch((e: unknown) => e)) as { code: string }).code;

describe('proposeRepair', () => {
  it('saves a waiting proposal that expires in 24 hours and moves the repair to waiting', async () => {
    kit = await buildProposalKit();
    const view = await proposeRepair(kit.proposalDeps, kit.repairId, restart);
    expect(view).toMatchObject({ kind: 'restart', app: 'shop', reason: 'It hung', status: 'waiting', repairId: kit.repairId, preview: null });
    expect(Date.parse(view.expiresAt) - Date.parse(view.createdAt)).toBe(24 * 3600_000);
    const [row] = await kit.db.select().from(repairs);
    expect(row?.state).toBe('waiting');
    const [saved] = await kit.db.select().from(repairProposals);
    expect(saved).toMatchObject({ appState: 'running', status: 'waiting' });
  });

  it('writes the audit line without the reason text and raises one notice', async () => {
    kit = await buildProposalKit();
    const view = await proposeRepair(kit.proposalDeps, kit.repairId, restart);
    const lines = (await kit.db.select().from(auditLog)).filter((l) => l.event === 'repair.proposed');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ actor: 'claude-repairer', target: view.id, result: 'ok' });
    expect(JSON.stringify(lines[0]?.detail)).not.toContain('It hung');
    const notices = await kit.db.select().from(alertOutbox);
    expect(notices).toHaveLength(1);
  });

  it('does not call the gatekeeper: proposing changes nothing on the server', async () => {
    kit = await buildProposalKit();
    await proposeRepair(kit.proposalDeps, kit.repairId, restart);
    expect(kit.calls).toEqual([]);
  });

  it('only a repair in progress can get a proposal', async () => {
    kit = await buildProposalKit();
    await proposeRepair(kit.proposalDeps, kit.repairId, restart);
    expect(await codeOf(proposeRepair(kit.proposalDeps, kit.repairId, restart))).toBe('REPAIR_BAD_MOVE');
    expect(await kit.db.select().from(repairProposals)).toHaveLength(1);
  });

  it('says REPAIR_NOT_FOUND for a repair that does not exist', async () => {
    kit = await buildProposalKit();
    expect(await codeOf(proposeRepair(kit.proposalDeps, crypto.randomUUID(), restart))).toBe('REPAIR_NOT_FOUND');
  });

  it('keeps nothing when the app is not allowed', async () => {
    kit = await buildProposalKit();
    expect(await codeOf(proposeRepair(kit.proposalDeps, kit.repairId, { ...restart, app: 'vigia-db-1' }))).toBe('REPAIR_NOT_ALLOWED');
    expect(await kit.db.select().from(repairProposals)).toHaveLength(0);
    expect((await kit.db.select().from(repairs))[0]?.state).toBe('in-progress');
  });

  it('keeps nothing when free-space has nothing to remove', async () => {
    kit = await buildProposalKit((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, data: { images: [], totalBytes: 0 } }));
    });
    expect(await codeOf(proposeRepair(kit.proposalDeps, kit.repairId, { kind: 'free-space', reason: 'r' }))).toBe('REPAIR_NOTHING_TO_FREE');
    expect(await kit.db.select().from(repairProposals)).toHaveLength(0);
  });

  it('shows how much free-space would free before anyone approves', async () => {
    kit = await buildProposalKit((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, data: { images: [{ id: 'sha256:a', tags: ['old:1'], sizeBytes: 300 }], totalBytes: 300 } }));
    });
    const view = await proposeRepair(kit.proposalDeps, kit.repairId, { kind: 'free-space', reason: 'Disk is full' });
    expect(view).toMatchObject({ kind: 'free-space', app: null, status: 'waiting', preview: { bytes: 300, images: 1 } });
  });
});
