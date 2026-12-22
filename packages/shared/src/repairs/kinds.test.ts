import { describe, expect, it } from 'vitest';
import { APP_REPAIR_KINDS, PROPOSAL_TTL_MS, ProposalStatus, ProposeInput, RepairKind } from './kinds.ts';

describe('repair kinds', () => {
  it('the closed list has exactly five kinds', () => {
    expect(RepairKind.options).toEqual(['restart', 'stop', 'start', 'backup', 'free-space']);
    expect(APP_REPAIR_KINDS).toEqual(['restart', 'stop', 'start']);
    expect(ProposalStatus.options).toHaveLength(7);
    expect(PROPOSAL_TTL_MS).toBe(24 * 3600_000);
  });

  it('refuses a kind outside the list', () => {
    for (const kind of ['shell', 'delete', 'update', 'RESTART', '']) {
      expect(ProposeInput.safeParse({ kind, app: 'shop', reason: 'why' }).success).toBe(false);
    }
  });

  it('restart, stop and start need an app', () => {
    for (const kind of APP_REPAIR_KINDS) {
      expect(ProposeInput.safeParse({ kind, reason: 'why' }).success).toBe(false);
      expect(ProposeInput.safeParse({ kind, app: 'shop', reason: 'why' }).success).toBe(true);
    }
  });

  it('refuses an app name that is not a name', () => {
    expect(ProposeInput.safeParse({ kind: 'restart', app: '../etc', reason: 'why' }).success).toBe(false);
  });

  it('backup and free-space take no app', () => {
    for (const kind of ['backup', 'free-space']) {
      expect(ProposeInput.safeParse({ kind, reason: 'why' }).success).toBe(true);
      expect(ProposeInput.safeParse({ kind, app: 'shop', reason: 'why' }).success).toBe(false);
    }
  });

  it('the reason is one to a thousand characters, with no control characters', () => {
    const base = { kind: 'backup' };
    expect(ProposeInput.safeParse({ ...base, reason: '' }).success).toBe(false);
    expect(ProposeInput.safeParse({ ...base, reason: 'x'.repeat(1001) }).success).toBe(false);
    expect(ProposeInput.safeParse({ ...base, reason: 'x'.repeat(1000) }).success).toBe(true);
    expect(ProposeInput.safeParse({ ...base, reason: 'a\u0000b' }).success).toBe(false);
    expect(ProposeInput.safeParse({ ...base, reason: 'a\nb' }).success).toBe(true);
  });

  it('refuses any extra key', () => {
    expect(ProposeInput.safeParse({ kind: 'backup', reason: 'why', force: true }).success).toBe(false);
  });
});
