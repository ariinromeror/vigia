import { AUDIT_KIND_OF, type AuditEntry } from '@vigia/shared';

/** An AuditEntry for tests; override only what the test cares about. */
export function auditEntry(patch: Partial<AuditEntry> = {}): AuditEntry {
  const event = patch.event ?? 'login.ok';
  return {
    id: 'a1',
    at: new Date(2026, 10, 30, 10, 31).toISOString(),
    actor: 'arin',
    event,
    kind: AUDIT_KIND_OF[event],
    target: null,
    detail: {},
    device: 'Linux',
    result: 'ok',
    ...patch,
  };
}

export function auditBody(entries: AuditEntry[], total = entries.length, page = 1) {
  return { entries, total, page };
}
