import type { Provider } from './connection-schemas.ts';

export type ProbeFailure = 'rejected' | 'unreachable' | 'timeout';

/** A failed provider check. The message may be logged by nobody: only `kind` ever leaves the API. */
export class ProbeError extends Error {
  override name = 'ProbeError';
  readonly kind: ProbeFailure;
  constructor(kind: ProbeFailure, message: string, options?: ErrorOptions) {
    super(message, options);
    this.kind = kind;
  }
}

/** Resolves when the provider accepts the key; throws ProbeError otherwise. */
export type ConnectionProbe = (provider: Provider, key: string) => Promise<void>;

const TIMEOUT_MS = 8_000;

function request(provider: Provider, key: string): { url: string; headers: Record<string, string> } {
  if (provider === 'groq') {
    return { url: 'https://api.groq.com/openai/v1/models', headers: { authorization: `Bearer ${key}` } };
  }
  return {
    url: 'https://api.anthropic.com/v1/models',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
  };
}

/** Lists the provider's models: proves the key works without spending tokens or choosing a model. */
export const httpProbe: ConnectionProbe = async (provider, key) => {
  const { url, headers } = request(provider, key);
  let status: number;
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    status = res.status;
  } catch (err) {
    const timedOut = err instanceof Error && err.name === 'TimeoutError';
    throw new ProbeError(timedOut ? 'timeout' : 'unreachable', `${provider}: no answer`);
  }
  if (status >= 200 && status < 300) return;
  throw new ProbeError(status === 401 || status === 403 ? 'rejected' : 'unreachable', `${provider}: status ${String(status)}`);
};
