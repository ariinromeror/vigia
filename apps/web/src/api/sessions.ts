import { apiFetch } from './api-fetch.ts';

/** Needs a session and a fresh 6-digit code; closes every other session and says how many were open. */
export async function closeOtherSessions(code: string): Promise<number> {
  const body = await apiFetch('/api/sessions/close-others', { method: 'POST', body: JSON.stringify({ code }) });
  return (body as { closed: number }).closed;
}
