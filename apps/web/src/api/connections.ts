import { apiFetch } from './api-fetch.ts';

export type Provider = 'groq' | 'claude';

export interface Connection {
  provider: Provider;
  last4: string;
  updatedAt: string;
}

export interface AiSettings {
  language: 'es' | 'en';
  summary: boolean;
  latest: {
    day: string;
    text: string;
    provider: string;
    /** Logins in the 24 h before the summary; missing in summaries made before v2. */
    access?: { panelOk: number; panelFailed: number; sshOk: number; sshFailed: number };
  } | null;
}

const base = (provider: Provider) => `/api/settings/connections/${provider}`;

export const listConnections = async () => (await apiFetch('/api/settings/connections')) as Connection[];

/** The pasted key travels once, with the fresh 6-digit code. The reply holds only the last 4. */
export const saveConnection = async (provider: Provider, key: string, code: string) =>
  (await apiFetch(base(provider), { method: 'PUT', body: JSON.stringify({ key, code }) })) as Connection;

export const removeConnection = async (provider: Provider, code: string) => {
  await apiFetch(base(provider), { method: 'DELETE', body: JSON.stringify({ code }) });
};

export const testConnection = async (provider: Provider) => {
  await apiFetch(`${base(provider)}/test`, { method: 'POST' });
};

export const readAiSettings = async () => (await apiFetch('/api/settings/ai')) as AiSettings;

export const writeAiSettings = async (change: Partial<Pick<AiSettings, 'language' | 'summary'>>) =>
  (await apiFetch('/api/settings/ai', { method: 'PUT', body: JSON.stringify(change) })) as AiSettings;
