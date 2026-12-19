import { afterEach, describe, expect, it } from 'vitest';
import { closeCurrent, setup, T0 } from '../alerts/test-fixture.ts';
import type { Db } from '../client.ts';
import { auditLog } from '../schema/audit.ts';
import { AuditWriteError, writeAudit } from './write-audit.ts';

afterEach(closeCurrent);

const base = { actor: 'arin', target: 'web', device: 'iPhone', result: 'ok' as const };

describe('writeAudit', () => {
  it('entry is written with kind from event', async () => {
    const { d, serverId } = await setup();
    await writeAudit(d, serverId, { ...base, event: 'action.done', detail: { app: 'web', action: 'restart' } }, T0);
    const [row] = await d.select().from(auditLog);
    expect(row).toMatchObject({ actor: 'arin', event: 'action.done', kind: 'action', target: 'web', device: 'iPhone', result: 'ok' });
    expect(row?.detail).toEqual({ app: 'web', action: 'restart' });
    expect(row?.at.toISOString()).toBe(T0.toISOString());
  });

  it('detail keeps only allowed keys', async () => {
    const { d, serverId } = await setup();
    const detail = { app: 'web', code: '123456', endpoint: 'https://push.example/x', note: 'private', totp: '654321' };
    await writeAudit(d, serverId, { ...base, event: 'action.requested', detail } as never, T0);
    const [row] = await d.select().from(auditLog);
    expect(row?.detail).toEqual({ app: 'web' });
    expect(JSON.stringify(row?.detail)).not.toContain('123456');
    expect(JSON.stringify(row?.detail)).not.toContain('push.example');
  });

  it('detail keeps the sign-in method', async () => {
    const { d, serverId } = await setup();
    await writeAudit(d, serverId, { ...base, event: 'login.ok', detail: { method: 'passkey' } }, T0);
    const [row] = await d.select().from(auditLog);
    expect(row?.detail).toEqual({ method: 'passkey' });
  });

  it('long title is cut to 120', async () => {
    const { d, serverId } = await setup();
    await writeAudit(d, serverId, { ...base, event: 'problem.status', detail: { title: 'x'.repeat(300), minutes: 5 } }, T0);
    const [row] = await d.select().from(auditLog);
    const detail = row?.detail as { title: string; minutes: number };
    expect(detail.title).toHaveLength(120);
    expect(detail.minutes).toBe(5);
  });

  it('store failure throws AUDIT_WRITE_FAILED', async () => {
    const broken = {
      insert: () => {
        throw new Error('disk full');
      },
    } as unknown as Db;
    const error = await writeAudit(broken, 'id', { ...base, event: 'logout', detail: {} }, T0).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AuditWriteError);
    expect(error).toMatchObject({ name: 'AuditWriteError', code: 'AUDIT_WRITE_FAILED' });
    expect((error as Error).cause).toBeInstanceOf(Error);
  });
});
