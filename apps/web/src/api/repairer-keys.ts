import { RepairerKeyCreated, RepairerKeyView } from '@vigia/shared';
import { apiFetch } from './api-fetch.ts';

const BASE = '/api/settings/repairer-keys';

export async function listRepairerKeys(): Promise<RepairerKeyView[]> {
  const { items } = (await apiFetch(BASE)) as { items: unknown[] };
  return items.map((item) => RepairerKeyView.parse(item));
}

/** Needs a fresh 6-digit code. The answer holds the key: it is the only time it is sent. */
export async function createRepairerKey(code: string): Promise<RepairerKeyCreated> {
  return RepairerKeyCreated.parse(await apiFetch(BASE, { method: 'POST', body: JSON.stringify({ code }) }));
}

export async function revokeRepairerKey(id: string): Promise<void> {
  await apiFetch(`${BASE}/${id}`, { method: 'DELETE' });
}
