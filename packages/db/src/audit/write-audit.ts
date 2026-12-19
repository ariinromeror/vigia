import { AUDIT_KIND_OF } from '@vigia/shared';
import type { AuditDetail, AuditEntry } from '@vigia/shared';
import type { Db } from '../client.ts';
import { auditLog } from '../schema/audit.ts';

const MAX_TEXT = 120;
const ALLOWED_KEYS = ['app', 'action', 'rule', 'from', 'to', 'scope', 'minutes', 'status', 'title', 'reason', 'label', 'method', 'count'] as const;

export class AuditWriteError extends Error {
  override name = 'AuditWriteError';
  readonly code = 'AUDIT_WRITE_FAILED';
}

/** Keeps only the closed list of keys; texts are cut to 120 characters. */
function cleanDetail(detail: AuditDetail): AuditDetail {
  const clean: Record<string, string | number> = {};
  for (const key of ALLOWED_KEYS) {
    const value = detail[key];
    if (typeof value === 'string') clean[key] = value.slice(0, MAX_TEXT);
    else if (typeof value === 'number') clean[key] = value;
  }
  return clean;
}

/** Appends one audit line. Any store failure becomes AUDIT_WRITE_FAILED. */
export async function writeAudit(
  db: Db,
  serverId: string,
  input: Omit<AuditEntry, 'id' | 'at' | 'kind'>,
  now: Date,
): Promise<void> {
  try {
    await db.insert(auditLog).values({
      serverId,
      at: now,
      actor: input.actor,
      event: input.event,
      kind: AUDIT_KIND_OF[input.event],
      target: input.target,
      detail: cleanDetail(input.detail),
      device: input.device,
      result: input.result,
    });
  } catch (cause) {
    throw new AuditWriteError('audit: could not write the audit line', { cause });
  }
}
