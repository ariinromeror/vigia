import { afterEach, describe, expect, it, vi } from 'vitest';
import { signRequest } from '@vigia/shared/signing';
import { GatekeeperError } from '../errors.ts';
import { type Harness, SECRET, START_MS, startHarness } from '../test/http-harness.ts';

let h: Harness;
afterEach(async () => {
  vi.restoreAllMocks();
  await h.close();
});

const OP = '/v1/ops/getHostStatus';
const ok = () => Promise.resolve({ fine: true });

describe('gatekeeper http server failures', () => {
  it('rejects a replayed request with 401', async () => {
    h = await startHarness({ handlers: { getHostStatus: ok } });
    const headers = signRequest(SECRET, { audience: 'gatekeeper', method: 'POST', path: OP, body: '{}' }, () => START_MS);
    expect((await h.send(OP, '{}', { headers })).status).toBe(200);
    const again = await h.send(OP, '{}', { headers });
    expect(again.status).toBe(401);
    expect(again.json.error?.message).toContain('replayed');
  });

  it('rejects a request signed before the server started', async () => {
    h = await startHarness({ handlers: { getHostStatus: ok } });
    const res = await h.signedPost(OP, '{}', START_MS - 5000);
    expect(res.status).toBe(401);
    expect(res.json.error?.message).toContain('before-start');
  });

  it('rejects a chunked body over the limit with 413 (not a reset)', async () => {
    h = await startHarness({ handlers: { getHostStatus: ok } });
    const chunks = Array.from({ length: 10 }, () => 'x'.repeat(2000));
    const res = await h.send(OP, '', { chunks });
    expect(res.status).toBe(413);
    expect(res.json.error?.code).toBe('GK_BODY_TOO_LARGE');
  });

  it('rejects bad JSON and unknown fields with 400 GK_BAD_BODY', async () => {
    h = await startHarness({ handlers: { getHostStatus: ok } });
    for (const body of ['{nope', '{"extra":1}']) {
      const res = await h.signedPost(OP, body);
      expect(res.status, body).toBe(400);
      expect(res.json.error?.code, body).toBe('GK_BAD_BODY');
    }
  });

  it('rejects a known op without handler with 404 GK_UNKNOWN_OP', async () => {
    h = await startHarness({ handlers: { getHostStatus: ok } });
    const res = await h.signedPost('/v1/ops/restartApp', '{}');
    expect(res.status).toBe(404);
    expect(res.json.error?.code).toBe('GK_UNKNOWN_OP');
  });

  it('a failing handler gives 500 without leaking the detail, which goes to the log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const boom = () => Promise.reject(new GatekeeperError('GK_HOST_READ', 'memory: cannot read /host/proc/meminfo'));
    h = await startHarness({ handlers: { getHostStatus: boom } });
    const res = await h.signedPost(OP, '{}');
    expect(res.status).toBe(500);
    expect(res.json.error?.code).toBe('GK_HOST_READ');
    expect(JSON.stringify(res.json)).not.toContain('/host/proc');
    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0]?.[0])).toContain('/host/proc/meminfo');
  });

  it('an unexpected error becomes GK_INTERNAL without stack or message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    h = await startHarness({ handlers: { getHostStatus: () => Promise.reject(new Error('secret /etc/x')) } });
    const res = await h.signedPost(OP, '{}');
    expect(res.status).toBe(500);
    expect(res.json.error?.code).toBe('GK_INTERNAL');
    expect(JSON.stringify(res.json)).not.toContain('/etc/x');
  });

  it('maps named gatekeeper errors to 403, 400 and 404 instead of 500 (a refused free-space is a 403)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const expected = { GK_NOT_MANAGEABLE: 403, GK_BAD_BODY: 400, GK_APP_NOT_FOUND: 404, GK_FREE_SPACE_UNSAFE: 403, GK_BACKUP_NOW: 500, GK_DOCKER: 500 } as const;
    for (const [code, status] of Object.entries(expected)) {
      const fail = () => Promise.reject(new GatekeeperError(code as keyof typeof expected, 'detail'));
      h = await startHarness({ handlers: { getHostStatus: fail } });
      const res = await h.signedPost(OP, '{}');
      expect(res.status, code).toBe(status);
      expect(res.json.error?.code, code).toBe(code);
      await h.close();
    }
    h = await startHarness();
  });
});
