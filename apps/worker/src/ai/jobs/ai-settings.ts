import { getSetting, setSetting } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { Lang } from '../ai-types.ts';

export type AiState = 'ok' | 'no-quota' | 'off';

/** Language of new explanations (`ai.language`, Spanish by default). */
export async function readLanguage(db: Db, serverId: string): Promise<Lang> {
  return (await getSetting(db, serverId, 'ai.language')) === 'en' ? 'en' : 'es';
}

/** The daily summary is off until Arin turns it on (`ai.summary`). */
export async function summaryEnabled(db: Db, serverId: string): Promise<boolean> {
  return (await getSetting(db, serverId, 'ai.summary')) === true;
}

/** Leaves the last outcome where the API can read it; only writes when it changed. */
export async function writeState(
  db: Db,
  serverId: string,
  state: AiState,
  now: Date,
): Promise<void> {
  const current = (await getSetting(db, serverId, 'ai.status')) as { state?: string } | undefined;
  if (current?.state !== state) await setSetting(db, serverId, 'ai.status', { state }, now);
}
