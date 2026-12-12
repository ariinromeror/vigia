import type { LightMyRequestResponse } from 'fastify';
import { signRequest } from '@vigia/shared/signing';
import type { TestApp } from './app.ts';

export const GATEKEEPER_IP = '172.30.0.20';

export const validHost = {
  at: '2026-12-11T10:00:00.000Z',
  cpuPct: 25,
  memUsedBytes: 1,
  memTotalBytes: 2,
  swapUsedBytes: 0,
  swapTotalBytes: 0,
  diskUsedBytes: 1,
  diskTotalBytes: 2,
  load1: 0.1,
  load5: 0.2,
  load15: 0.3,
  netRxBps: 0,
  netTxBps: 0,
  uptimeS: 100,
  tempC: null,
  battery: null,
  smart: null,
  facts: null,
};

export const validApps = { at: '2026-12-11T10:00:00.000Z', apps: [] };

export function signHeaders(t: TestApp, path: string, body: string): Record<string, string> {
  const secret = t.config.gatekeeperSecret;
  if (!secret) throw new Error('test: gatekeeper secret is not configured');
  return signRequest(secret, { audience: 'api', method: 'POST', path, body }, () => t.clock.now);
}

export interface SignedPostOptions {
  remoteAddress?: string;
  /** Raw body to send instead of JSON.stringify(payload). */
  rawBody?: string;
  /** Skip signing; pass the signature headers yourself (replay and tamper tests). */
  headers?: Record<string, string>;
  sign?: boolean;
}

/** POSTs like the gatekeeper does: signed JSON, no origin header. */
export function signedPost(
  t: TestApp,
  path: string,
  payload: unknown,
  opts: SignedPostOptions = {},
): Promise<LightMyRequestResponse> {
  const body = opts.rawBody ?? JSON.stringify(payload);
  const signature = opts.sign === false ? {} : signHeaders(t, path, body);
  return t.app.inject({
    method: 'POST',
    url: path,
    remoteAddress: opts.remoteAddress ?? GATEKEEPER_IP,
    headers: { ...signature, 'content-type': 'application/json', ...opts.headers },
    payload: body,
  });
}
