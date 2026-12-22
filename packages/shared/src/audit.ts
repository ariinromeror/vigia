import { z } from 'zod';

export const AuditKind = z.enum(['access', 'action', 'settings', 'problem', 'repair']);
export type AuditKind = z.infer<typeof AuditKind>;

export const AuditEvent = z.enum([
  'login.ok',
  'login.failed',
  'logout',
  'action.requested',
  'action.done',
  'action.failed',
  'action.code-rejected',
  'action.code-locked',
  'rules.changed',
  'maintenance.started',
  'maintenance.extended',
  'maintenance.ended',
  'notify.changed',
  'push.added',
  'push.removed',
  'check.created',
  'check.changed',
  'check.deleted',
  'problem.status',
  'connection.saved',
  'connection.removed',
  'connection.test',
  'heartbeat.saved',
  'heartbeat.removed',
  'noise.proposed',
  'noise.approved',
  'noise.rejected',
  'noise.removed',
  'passkey.added',
  'passkey.removed',
  'sessions.closed',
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
]);
export type AuditEvent = z.infer<typeof AuditEvent>;

/** Which screen filter an event belongs to. */
export const AUDIT_KIND_OF: Record<AuditEvent, AuditKind> = {
  'login.ok': 'access',
  'login.failed': 'access',
  logout: 'access',
  'action.requested': 'action',
  'action.done': 'action',
  'action.failed': 'action',
  'action.code-rejected': 'action',
  'action.code-locked': 'action',
  'rules.changed': 'settings',
  'maintenance.started': 'settings',
  'maintenance.extended': 'settings',
  'maintenance.ended': 'settings',
  'notify.changed': 'settings',
  'push.added': 'settings',
  'push.removed': 'settings',
  'check.created': 'settings',
  'check.changed': 'settings',
  'check.deleted': 'settings',
  'problem.status': 'problem',
  'connection.saved': 'settings',
  'connection.removed': 'settings',
  'connection.test': 'settings',
  'heartbeat.saved': 'settings',
  'heartbeat.removed': 'settings',
  'noise.proposed': 'settings',
  'noise.approved': 'settings',
  'noise.rejected': 'settings',
  'noise.removed': 'settings',
  'passkey.added': 'settings',
  'passkey.removed': 'settings',
  'sessions.closed': 'access',
  'repairer.key-created': 'repair',
  'repairer.key-revoked': 'repair',
  'repairer.used': 'repair',
  'repairer.denied': 'repair',
  'repair.state': 'repair',
  'repair.proposed': 'repair',
  'repair.approved': 'repair',
  'repair.rejected': 'repair',
  'repair.done': 'repair',
  'repair.failed': 'repair',
};

export const AuditResult = z.enum(['ok', 'rejected', 'failed', 'pending']);
export type AuditResult = z.infer<typeof AuditResult>;

/** Closed list of keys a detail may carry; never codes, passwords, notes or endpoints. */
export type AuditDetail = Partial<
  Record<
    'app' | 'action' | 'rule' | 'from' | 'to' | 'scope' | 'minutes' | 'status' | 'title' | 'reason' | 'label' | 'method' | 'count',
    string | number
  >
>;

export type AuditEntry = {
  id: string;
  at: string;
  actor: string;
  event: AuditEvent;
  kind: AuditKind;
  target: string | null;
  detail: AuditDetail;
  device: string | null;
  result: AuditResult;
};

export const AuditRange = z.enum(['today', '7d', '30d', 'all']);
export type AuditRange = z.infer<typeof AuditRange>;

export const AuditQuerySchema = z.object({
  kind: AuditKind.optional(),
  range: AuditRange.default('7d'),
  page: z.coerce.number().int().min(1).default(1),
});
export type AuditQuery = z.infer<typeof AuditQuerySchema>;
