import { LoginMethods, PasskeyView } from '@vigia/shared';
import { apiFetch } from './api-fetch.ts';

const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

/** Public: does any device have face / fingerprint sign-in? */
export async function readLoginMethods(): Promise<LoginMethods> {
  return LoginMethods.parse(await apiFetch('/api/auth/methods'));
}

/** Public: the challenge the device must sign to sign in. */
export function readLoginOptions(): Promise<unknown> {
  return apiFetch('/api/auth/passkey/options', post({}));
}

/** Public: the device's answer. The reply is the new session. */
export function sendLogin(response: unknown): Promise<unknown> {
  return apiFetch('/api/auth/passkey/verify', post({ response }));
}

/** Needs a session and a fresh 6-digit code; answers with the options to create a key. */
export function readCreateOptions(code: string): Promise<unknown> {
  return apiFetch('/api/passkeys/options', post({ code }));
}

export async function addPasskey(label: string, response: unknown): Promise<PasskeyView> {
  return PasskeyView.parse(await apiFetch('/api/passkeys', post({ label, response })));
}

export async function listPasskeys(): Promise<PasskeyView[]> {
  const body = await apiFetch('/api/passkeys');
  const { items } = body as { items: unknown[] };
  return items.map((item) => PasskeyView.parse(item));
}

export async function removePasskey(id: string): Promise<void> {
  await apiFetch(`/api/passkeys/${id}`, { method: 'DELETE' });
}
