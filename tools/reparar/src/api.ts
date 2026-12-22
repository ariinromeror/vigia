import { KEY_INVALID_TEXT, RepairCliError } from './errors.ts';

export interface Api {
  get(path: string): Promise<unknown>;
  post(path: string, body: unknown): Promise<unknown>;
}

const TIMEOUT_MS = 20_000;
/** What a key looks like, so one that sneaks into a message is covered before it is shown. */
const KEY_SHAPE = /vgr_[A-Za-z0-9_-]{8,}/g;

/** Text that is safe to show: no key, however it got there. */
export function hideKey(text: string, key: string): string {
  const cleaned = key === '' ? text : text.split(key).join('vgr_…');
  return cleaned.replace(KEY_SHAPE, 'vgr_…');
}

function refusalName(body: unknown, key: string): string {
  const error = (body as { error?: unknown } | null)?.error;
  return typeof error === 'string' ? hideKey(error, key).slice(0, 80) : 'no name given';
}

function failFor(status: number, body: unknown, key: string): RepairCliError {
  if (status === 401) return new RepairCliError('REPAIR_CLI_KEY_INVALID', KEY_INVALID_TEXT);
  if (status === 403) return new RepairCliError('REPAIR_CLI_NETWORK', 'Conéctate a la red privada (Tailscale)');
  if (status === 429) return new RepairCliError('REPAIR_CLI_RATE_LIMITED', 'too many requests: wait a minute and try again');
  if (status >= 500) return new RepairCliError('REPAIR_CLI_SERVER', `the panel answered ${String(status)}`);
  return new RepairCliError('REPAIR_CLI_REFUSED', `the panel refused it (${String(status)}): ${refusalName(body, key)}`);
}

export function createApi(config: { url: string; key: string; fetchFn?: typeof fetch }): Api {
  const doFetch = config.fetchFn ?? fetch;

  async function call(method: 'GET' | 'POST', path: string, body?: unknown): Promise<unknown> {
    let response: Response;
    try {
      response = await doFetch(`${config.url}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${config.key}`,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new RepairCliError('REPAIR_CLI_SERVER', 'cannot reach the panel (no network, or it is slow)');
    }
    const parsed: unknown = await response.json().catch(() => null);
    if (!response.ok) throw failFor(response.status, parsed, config.key);
    return parsed;
  }

  return {
    get: (path) => call('GET', path),
    post: (path, body) => call('POST', path, body),
  };
}
