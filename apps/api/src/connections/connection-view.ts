import type { ConnectionView } from '@vigia/db';

export interface ConnectionJson {
  provider: string;
  last4: string;
  updatedAt: string;
}

/** The only shape a connection leaves the API in: provider, last 4 and date. Never the key or cipher. */
export function toConnectionJson(row: ConnectionView): ConnectionJson {
  return { provider: row.provider, last4: row.last4, updatedAt: row.updatedAt.toISOString() };
}
