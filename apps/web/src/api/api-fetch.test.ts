import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { mockApi, callsTo } from '../test/fetch-mock.ts';
import {
  ApiRequestError,
  apiFetch,
  configureApi,
  expireSession,
  setCsrfToken,
} from './api-fetch.ts';
import { getNetwork, setNetwork, type Network } from './network.ts';

const savedNetwork = getNetwork();
const navigate = vi.fn();
const clearSession = vi.fn();

beforeEach(() => {
  navigate.mockClear();
  clearSession.mockClear();
  configureApi({ navigate, clearSession });
  setCsrfToken(null);
});
afterEach(() => {
  setNetwork(savedNetwork);
});

describe('apiFetch session expiry', () => {
  it('on 401 with a session open: clears it, navigates once and still throws', async () => {
    setCsrfToken('tok');
    mockApi({ 'GET /api/session': () => ({ status: 401 }) });
    const error = await apiFetch('/api/session').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiRequestError);
    expect((error as ApiRequestError).status).toBe(401);
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/login?expired=1');
    expect(clearSession).toHaveBeenCalledOnce();
  });
  it('does not navigate again once the token was cleared', async () => {
    setCsrfToken('tok');
    mockApi({ 'GET /api/session': () => ({ status: 401 }) });
    await apiFetch('/api/session').catch(() => undefined);
    await apiFetch('/api/session').catch(() => undefined);
    expect(navigate).toHaveBeenCalledOnce();
  });
  it('does not navigate on 401 when no session was open', async () => {
    mockApi({ 'GET /api/session': () => ({ status: 401 }) });
    await expect(apiFetch('/api/session')).rejects.toBeInstanceOf(ApiRequestError);
    expect(navigate).not.toHaveBeenCalled();
    expect(clearSession).not.toHaveBeenCalled();
  });
  it('does not navigate on 401 from the login endpoint', async () => {
    setCsrfToken('tok');
    mockApi({
      'POST /api/auth/login': () => ({ status: 401, body: { error: 'invalid_credentials' } }),
    });
    await expect(apiFetch('/api/auth/login', { method: 'POST', body: '{}' })).rejects.toThrow();
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('apiFetch action codes', () => {
  it('wrong action code does not expire the session', async () => {
    setCsrfToken('tok');
    mockApi({
      'POST /api/apps/nube/actions': () => ({ status: 401, body: { error: 'ACTION_CODE_INVALID' } }),
    });
    const error = await apiFetch('/api/apps/nube/actions', { method: 'POST', body: '{}' }).catch(
      (e: unknown) => e,
    );
    expect((error as ApiRequestError).code).toBe('ACTION_CODE_INVALID');
    expect(navigate).not.toHaveBeenCalled();
    expect(clearSession).not.toHaveBeenCalled();
  });

  it('a wrong noise-rule code keeps its name and does not expire the session', async () => {
    setCsrfToken('tok');
    mockApi({
      'POST /api/noise-rules/approve': () => ({ status: 401, body: { error: 'NOISE_CODE_INVALID' } }),
    });
    const error = await apiFetch('/api/noise-rules/approve', { method: 'POST', body: '{}' }).catch(
      (e: unknown) => e,
    );
    expect((error as ApiRequestError).code).toBe('NOISE_CODE_INVALID');
    expect(navigate).not.toHaveBeenCalled();
    expect(clearSession).not.toHaveBeenCalled();
  });
});

describe('apiFetch repairs', () => {
  it('a refused repair keeps its name', async () => {
    mockApi({ 'POST /api/repairs/proposals/x/approve': () => ({ status: 409, body: { error: 'REPAIR_PROPOSAL_TAKEN' } }) });
    const error = await apiFetch('/api/repairs/proposals/x/approve', { method: 'POST', body: '{}' }).catch((e: unknown) => e);
    expect((error as ApiRequestError).code).toBe('REPAIR_PROPOSAL_TAKEN');
  });
});

describe('apiFetch passkeys', () => {
  it('a wrong security code keeps its name and does not expire the session', async () => {
    setCsrfToken('tok');
    mockApi({ 'POST /api/passkeys/options': () => ({ status: 401, body: { error: 'SECURITY_CODE_INVALID' } }) });
    const error = await apiFetch('/api/passkeys/options', { method: 'POST', body: '{}' }).catch((e: unknown) => e);
    expect((error as ApiRequestError).code).toBe('SECURITY_CODE_INVALID');
    expect(clearSession).not.toHaveBeenCalled();
  });

  it('a refused key keeps its name and does not expire the session', async () => {
    setCsrfToken('tok');
    mockApi({ 'POST /api/passkeys': () => ({ status: 401, body: { error: 'PASSKEY_REJECTED' } }) });
    const error = await apiFetch('/api/passkeys', { method: 'POST', body: '{}' }).catch((e: unknown) => e);
    expect((error as ApiRequestError).code).toBe('PASSKEY_REJECTED');
    expect(clearSession).not.toHaveBeenCalled();
  });

  it('the two face sign-in doors are treated like the password login', async () => {
    setCsrfToken('tok');
    mockApi({
      'POST /api/auth/passkey/options': () => ({ status: 401, body: { error: 'unauthorized' } }),
      'POST /api/auth/passkey/verify': () => ({ status: 401, body: { error: 'PASSKEY_UNKNOWN' } }),
    });
    await apiFetch('/api/auth/passkey/options', { method: 'POST', body: '{}' }).catch(() => undefined);
    const error = await apiFetch('/api/auth/passkey/verify', { method: 'POST', body: '{}' }).catch((e: unknown) => e);
    expect((error as ApiRequestError).code).toBe('PASSKEY_UNKNOWN');
    expect(clearSession).not.toHaveBeenCalled();
  });
});

describe('apiFetch requests', () => {
  it('POST sends the CSRF header, same-origin credentials and JSON content type', async () => {
    setCsrfToken('tok');
    const fetchMock = mockApi({ 'POST /api/x': () => ({ status: 200, body: {} }) });
    await apiFetch('/api/x', { method: 'POST', body: '{"a":1}' });
    const init = callsTo(fetchMock, 'POST /api/x')[0]?.[1];
    expect(init?.credentials).toBe('same-origin');
    const headers = new Headers(init?.headers);
    expect(headers.get('x-csrf-token')).toBe('tok');
    expect(headers.get('content-type')).toBe('application/json');
  });
  it('GET sends no CSRF header', async () => {
    setCsrfToken('tok');
    const fetchMock = mockApi({ 'GET /api/x': () => ({ status: 200, body: {} }) });
    await apiFetch('/api/x');
    const init = callsTo(fetchMock, 'GET /api/x')[0]?.[1];
    expect(new Headers(init?.headers).get('x-csrf-token')).toBeNull();
  });
});

describe('apiFetch network door', () => {
  it('apiFetch goes through getNetwork().fetch', async () => {
    const globalFetch = mockApi({});
    const networkFetch = vi.fn<Network['fetch']>(() =>
      Promise.resolve(new Response('{"ok":true}')),
    );
    setNetwork({ ...getNetwork(), fetch: networkFetch });
    await expect(apiFetch('/api/x')).resolves.toEqual({ ok: true });
    expect(networkFetch).toHaveBeenCalledOnce();
    expect(networkFetch.mock.calls[0]?.[0]).toBe('/api/x');
    expect(globalFetch).not.toHaveBeenCalled();
  });
});

describe('apiFetch responses', () => {
  it('resolves undefined on 204', async () => {
    mockApi({ 'POST /api/x': () => ({ status: 204 }) });
    await expect(apiFetch('/api/x', { method: 'POST' })).resolves.toBeUndefined();
  });
  it('exposes code and retryAfterSeconds from the error body', async () => {
    mockApi({
      'POST /api/x': () => ({ status: 429, body: { error: 'locked', retryAfterSeconds: 120 } }),
    });
    const error = (await apiFetch('/api/x', { method: 'POST' }).catch(
      (e: unknown) => e,
    )) as ApiRequestError;
    expect(error.name).toBe('ApiRequestError');
    expect(error.status).toBe(429);
    expect(error.code).toBe('locked');
    expect(error.retryAfterSeconds).toBe(120);
  });
  it('leaves code undefined when the error body is not JSON', async () => {
    mockApi({ 'GET /api/x': () => ({ status: 500, body: 'Internal Server Error' }) });
    const error = (await apiFetch('/api/x').catch((e: unknown) => e)) as ApiRequestError;
    expect(error.status).toBe(500);
    expect(error.code).toBeUndefined();
  });
});

describe('expireSession', () => {
  it('expireSession sends to login with expired notice', () => {
    setCsrfToken('tok');
    expireSession();
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/login?expired=1');
    expect(clearSession).toHaveBeenCalledOnce();
  });
});
