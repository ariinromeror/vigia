import { VisitReply } from '@vigia/shared';
import type { VisitRecap } from '@vigia/shared';
import { apiFetch } from './api-fetch.ts';

/** Tells the server the person is using the panel; returns what happened while they were away, if anything. */
export async function sendVisit(): Promise<VisitRecap | null> {
  const body = await apiFetch('/api/visit', { method: 'POST' });
  return VisitReply.parse(body).recap;
}
