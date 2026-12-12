import type { AuditEntry, AuditQuery } from '@vigia/shared';
import { apiFetch } from './api-fetch.ts';

export interface AuditPageData {
  entries: AuditEntry[];
  total: number;
  page: number;
}

/** "/api/audit?range=7d&kind=settings&page=2": `range` is always sent, the rest only when active. */
export function auditUrl(query: AuditQuery): string {
  const params = new URLSearchParams({ range: query.range });
  if (query.kind) params.set('kind', query.kind);
  if (query.page > 1) params.set('page', String(query.page));
  return `/api/audit?${params.toString()}`;
}

/** One page of the audit log, newest first. */
export async function fetchAudit(query: AuditQuery): Promise<AuditPageData> {
  return (await apiFetch(auditUrl(query))) as AuditPageData;
}
