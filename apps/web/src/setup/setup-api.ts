import { SetupAddressSchema, SetupStateSchema } from '@vigia/shared';
import type { SetupAddress, SetupPhase } from '@vigia/shared';
import { ApiRequestError, apiFetch } from '../api/api-fetch.ts';
import { parseSession } from '../session/parse-session.ts';

const json = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

export async function fetchSetupPhase(): Promise<SetupPhase> {
  return SetupStateSchema.parse(await apiFetch('/api/setup/state')).phase;
}

export async function unlockSetup(code: string): Promise<void> {
  await apiFetch('/api/setup/unlock', json({ code }));
}

export async function fetchSetupAddress(): Promise<SetupAddress> {
  return SetupAddressSchema.parse(await apiFetch('/api/setup/address'));
}

export async function createSetupUser(username: string, password: string): Promise<void> {
  await apiFetch('/api/setup/user', json({ username, password }));
}

export interface TotpEnrolment {
  qrSvg: string;
  secret: string;
}

export async function fetchSetupTotp(): Promise<TotpEnrolment> {
  const body = (await apiFetch('/api/setup/totp')) as Partial<TotpEnrolment>;
  if (typeof body.qrSvg !== 'string' || typeof body.secret !== 'string') {
    throw new ApiRequestError(502, 'SETUP_BAD_REPLY');
  }
  return { qrSvg: body.qrSvg, secret: body.secret };
}

/** Confirms the 6-digit code: the server creates the user and replies with a normal session. */
export async function confirmSetupTotp(code: string) {
  return parseSession(await apiFetch('/api/setup/totp', json({ code })));
}

export async function finishSetup(): Promise<void> {
  await apiFetch('/api/setup/finish', { method: 'POST' });
}

export async function saveHeartbeatUrl(url: string, code: string): Promise<void> {
  await apiFetch('/api/settings/heartbeat', { method: 'PUT', body: JSON.stringify({ url, code }) });
}
