import { describe, expect, it } from 'vitest';
import { AUDIT_KIND_OF, AuditEvent, AuditKind, AuditQuerySchema } from './audit.ts';

describe('audit', () => {
  it('every event has a kind', () => {
    for (const event of AuditEvent.options) {
      expect(AuditKind.options).toContain(AUDIT_KIND_OF[event]);
    }
    expect(Object.keys(AUDIT_KIND_OF)).toHaveLength(AuditEvent.options.length);
  });

  it('the noise rule events are settings', () => {
    for (const event of ['noise.proposed', 'noise.approved', 'noise.rejected', 'noise.removed'] as const) {
      expect(AUDIT_KIND_OF[event]).toBe('settings');
    }
  });

  it('the passkey events are settings', () => {
    for (const event of ['passkey.added', 'passkey.removed'] as const) {
      expect(AUDIT_KIND_OF[event]).toBe('settings');
    }
  });

  it('the ten repair events are of the repair kind', () => {
    const repairEvents = [
      'repairer.key-created',
      'repairer.key-revoked',
      'repairer.used',
      'repairer.denied',
      'repair.state',
      'repair.proposed',
      'repair.approved',
      'repair.rejected',
      'repair.done',
      'repair.failed',
    ] as const;
    for (const event of repairEvents) {
      expect(AuditEvent.options).toContain(event);
      expect(AUDIT_KIND_OF[event]).toBe('repair');
    }
    expect(AuditKind.options).toContain('repair');
  });

  it('closing the other sessions is an access event', () => {
    expect(AUDIT_KIND_OF['sessions.closed']).toBe('access');
  });

  it('bad range is invalid', () => {
    expect(AuditQuerySchema.safeParse({ range: '1y' }).success).toBe(false);
  });

  it('defaults to 7d page 1 and coerces page from a string', () => {
    expect(AuditQuerySchema.parse({})).toEqual({ range: '7d', page: 1 });
    expect(AuditQuerySchema.parse({ page: '3', kind: 'action' }).page).toBe(3);
    expect(AuditQuerySchema.safeParse({ page: '0' }).success).toBe(false);
  });
});
