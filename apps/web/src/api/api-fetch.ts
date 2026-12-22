import { ApiError } from '@vigia/shared';
import { getNetwork } from './network.ts';

/** A request that failed. status 0 means the server could not be reached. */
export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly retryAfterSeconds: number | undefined;
  /** The raw JSON of the error reply, for screens that read extra fields (e.g. which number was refused). */
  readonly body: unknown;

  constructor(status: number, code?: string, retryAfterSeconds?: number, body?: unknown) {
    super(`ApiRequestError: request failed with status ${String(status)}`);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
    this.body = body;
  }
}

interface ApiHooks {
  navigate: (to: string) => void;
  clearSession: () => void;
}

// Module-level state on purpose: apiFetch is called from anywhere, and a single
// browser tab has a single session. SessionProvider sets both pieces.
let hooks: ApiHooks = { navigate: () => undefined, clearSession: () => undefined };
let csrfToken: string | null = null;

export function configureApi(next: ApiHooks): void {
  hooks = next;
}

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

/** Ends the local session and sends the user to the login page with the expired notice. */
export function expireSession(): void {
  csrfToken = null;
  hooks.navigate('/login?expired=1');
  hooks.clearSession();
}

// The sign-in doors: a 401 there is a refused sign-in, never an expired session.
const LOGIN_PATHS = ['/api/auth/login', '/api/auth/passkey/options', '/api/auth/passkey/verify'];
const SAFE_METHODS = ['GET', 'HEAD'];

function buildInit(init: RequestInit): RequestInit {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  if (init.body !== undefined && init.body !== null)
    headers.set('content-type', 'application/json');
  if (csrfToken !== null && !SAFE_METHODS.includes(method)) headers.set('x-csrf-token', csrfToken);
  return { ...init, headers, credentials: 'same-origin' };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

const NAMED_CODE = /^(ACTION|AUDIT|CONNECTION|AI|SETUP|HEARTBEAT|NOISE|PASSKEY|SECURITY|REPAIR)_[A-Z_]+$/;

/** Action, audit, connection, AI, setup, heartbeat, noise-rule, passkey, security-code and repair errors carry their own names, which ApiError does not list. */
function namedCode(body: unknown): string | undefined {
  const code = (body as { error?: unknown } | null | undefined)?.error;
  return typeof code === 'string' && NAMED_CODE.test(code) ? code : undefined;
}

async function toRequestError(response: Response): Promise<ApiRequestError> {
  const body = await readJson(response);
  const parsed = ApiError.safeParse(body);
  if (!parsed.success) return new ApiRequestError(response.status, namedCode(body), undefined, body);
  return new ApiRequestError(
    response.status,
    parsed.data.error,
    parsed.data.retryAfterSeconds,
    body,
  );
}

/** Calls the API once (no retries). Resolves the JSON body, or undefined for 204. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<unknown> {
  let response: Response;
  try {
    response = await getNetwork().fetch(path, buildInit(init));
  } catch {
    throw new ApiRequestError(0, 'network_error');
  }
  if (response.ok) return response.status === 204 ? undefined : readJson(response);
  const failure = await toRequestError(response);
  const wrongActionCode =
    failure.code?.startsWith('ACTION_CODE_') === true ||
    failure.code?.startsWith('CONNECTION_CODE_') === true ||
    failure.code?.startsWith('NOISE_CODE_') === true ||
    failure.code?.startsWith('SECURITY_CODE_') === true ||
    failure.code?.startsWith('PASSKEY_') === true;
  if (response.status === 401 && csrfToken !== null && !LOGIN_PATHS.includes(path) && !wrongActionCode) {
    expireSession();
  }
  throw failure;
}
