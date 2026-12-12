import { auditLog } from '@vigia/db';
import type { Db } from '@vigia/db';
import { describe, expect, it, vi } from 'vitest';
import { auditFrom, safeAudit } from './audit-request.ts';

describe('auditFrom', () => {
  it('device is a label never an ip', () => {
    const request = {
      session: { username: 'arin' },
      headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari' },
      ip: '203.0.113.9',
    };
    const from = auditFrom(request as never);
    expect(from).toStrictEqual({ actor: 'arin', device: 'iPhone' });
    expect(JSON.stringify(from)).not.toContain('203.0.113.9');
  });

  it('without a session the actor is unknown', () => {
    expect(auditFrom({ session: null, headers: {} })).toStrictEqual({ actor: 'unknown', device: 'otro' });
  });
});

describe('safeAudit', () => {
  const input = { actor: 'arin', target: null, device: null, event: 'logout', result: 'ok', detail: {} } as const;

  it('safe audit does not throw', async () => {
    const db = {
      insert: () => {
        throw new Error('store is down');
      },
    } as unknown as Db;
    const log = { error: vi.fn() };
    await expect(safeAudit({ db, serverId: 's', now: () => 0, log }, input)).resolves.toBeUndefined();
    expect(log.error).toHaveBeenCalledWith(expect.anything(), expect.stringContaining('AUDIT_WRITE_FAILED'));
  });

  it('writes the line when the store works', async () => {
    const rows: unknown[] = [];
    const db = {
      insert: (table: unknown) => ({
        values: (v: unknown) => {
          expect(table).toBe(auditLog);
          rows.push(v);
          return Promise.resolve();
        },
      }),
    } as unknown as Db;
    await safeAudit({ db, serverId: 's', now: () => 5, log: { error: vi.fn() } }, input);
    expect(rows).toHaveLength(1);
  });
});
