import type { LightMyRequestResponse } from 'fastify';
import { ORIGIN, buildTestApp, login, sessionCookie } from './app.ts';
import { codeAt } from './user.ts';
import { createSoftPasskey } from './soft-passkey.ts';
import type { SoftPasskey, SoftTweak } from './soft-passkey.ts';

/** A panel with a signed-in user and the calls the passkey tests make again and again. */
export async function startPasskeyApp(envOverrides: NodeJS.ProcessEnv = {}) {
  const t = await buildTestApp(envOverrides);
  const signIn = async () => {
    t.clock.now += 30_000;
    const res = await login(t);
    const csrf = res.json<{ csrfToken: string }>().csrfToken;
    return { cookie: sessionCookie(res), csrf };
  };
  const first = await signIn();
  const asSession = (s: { cookie: string; csrf: string }) => ({ origin: ORIGIN, cookie: s.cookie, 'x-csrf-token': s.csrf });
  /** Each code moves the clock one TOTP step so it is always fresh. */
  const freshCode = () => {
    t.clock.now += 30_000;
    return codeAt(t.secret, t.clock.now);
  };
  const call = (
    method: 'GET' | 'POST' | 'DELETE',
    url: string,
    payload?: object,
    headers: Record<string, string> = asSession(first),
  ) => t.app.inject({ method, url, headers, ...(payload ? { payload } : {}) });
  /** Asks for the options with a fresh code, as the web does. */
  const optionsFor = (headers?: Record<string, string>, code = freshCode()) =>
    call('POST', '/api/passkeys/options', { code }, headers);
  /** The whole sign-up: code, options, the device's answer, save. */
  const addKey = async (
    soft: SoftPasskey = createSoftPasskey(),
    options: { label?: string; tweak?: SoftTweak; headers?: Record<string, string> } = {},
  ): Promise<{ soft: SoftPasskey; res: LightMyRequestResponse }> => {
    const asked = await optionsFor(options.headers);
    if (asked.statusCode !== 200) throw new Error(`test: options answered ${String(asked.statusCode)}`);
    const response = soft.register(asked.json(), options.tweak);
    const res = await call('POST', '/api/passkeys', { label: options.label ?? 'iPhone', response }, options.headers);
    return { soft, res };
  };
  /** Sign in with the key, from a browser that has no session. */
  const publicHeaders = (extra: Record<string, string> = {}) => ({ origin: ORIGIN, ...extra });
  const keyOptions = (extra?: Record<string, string>) =>
    t.app.inject({ method: 'POST', url: '/api/auth/passkey/options', headers: publicHeaders(extra) });
  const keyVerify = (response: object, extra?: Record<string, string>) =>
    t.app.inject({ method: 'POST', url: '/api/auth/passkey/verify', headers: publicHeaders(extra), payload: { response } });
  const keyLogin = async (soft: SoftPasskey, tweak?: SoftTweak, extra?: Record<string, string>) => {
    const asked = await keyOptions(extra);
    if (asked.statusCode !== 200) throw new Error(`test: sign-in options answered ${String(asked.statusCode)}`);
    return keyVerify(soft.login(asked.json(), tweak), extra);
  };
  /** The headers of a session opened by a sign-in answer, for the calls that follow. */
  const headersOf = (res: LightMyRequestResponse) => {
    const cookies = res.headers['set-cookie'];
    const session = (Array.isArray(cookies) ? cookies : [String(cookies)]).find((c) => c.startsWith('__Host-'));
    return asSession({ cookie: session?.split(';')[0] ?? '', csrf: res.json<{ csrfToken: string }>().csrfToken });
  };
  return { t, call, headersOf, keyOptions, keyVerify, keyLogin, freshCode, optionsFor, addKey, signIn, asSession, first: asSession(first) };
}

export type PasskeyApp = Awaited<ReturnType<typeof startPasskeyApp>>;
