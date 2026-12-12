import { afterEach, describe, expect, it } from 'vitest';
import { HostStatus } from '@vigia/shared';
import { readHostStatus } from '../host/host-status.ts';
import { type Harness, startHarness } from '../test/http-harness.ts';
import { FIXTURE_SMART, FIXTURE_SYS, FIXTURE_PROC } from '../test/paths.ts';
import { tmpdir } from 'node:os';

let h: Harness;
afterEach(async () => {
  await h.close();
});

const OP = '/v1/ops/getHostStatus';
const ok = () => Promise.resolve({ fine: true });

describe('gatekeeper http server', () => {
  it('rejects unsigned request with 401 and code GK_UNSIGNED', async () => {
    h = await startHarness({ handlers: { getHostStatus: ok } });
    const res = await h.send(OP, '{}');
    expect(res.status).toBe(401);
    expect(res.json).toMatchObject({ ok: false, error: { code: 'GK_UNSIGNED' } });
    expect(res.json.error?.message).toContain('missing-headers');
    expect(res.headers['content-type']).toContain('application/json');
  });

  it('rejects unknown op with 404 GK_UNKNOWN_OP', async () => {
    h = await startHarness({ handlers: { getHostStatus: ok } });
    const res = await h.signedPost('/v1/ops/dropEverything', '{}');
    expect(res.status).toBe(404);
    expect(res.json.error?.code).toBe('GK_UNKNOWN_OP');
  });

  it('rejects source ip other than api with 403 GK_SOURCE', async () => {
    h = await startHarness({ apiIp: '10.9.9.9', handlers: { getHostStatus: ok } });
    const res = await h.signedPost(OP, '{}');
    expect(res.status).toBe(403);
    expect(res.json.error?.code).toBe('GK_SOURCE');
  });

  it('rejects body over 16 KB with 413', async () => {
    h = await startHarness({ handlers: { getHostStatus: ok } });
    const res = await h.signedPost(OP, JSON.stringify({ pad: 'x'.repeat(20_000) }));
    expect(res.status).toBe(413);
    expect(res.json.error?.code).toBe('GK_BODY_TOO_LARGE');
  });

  it('getHostStatus returns HostStatus', async () => {
    const paths = { proc: FIXTURE_PROC, sys: FIXTURE_SYS, root: tmpdir(), smartFile: FIXTURE_SMART, factsFile: '/nonexistent/host-facts.json' };
    const getHostStatus = async () => (await readHostStatus(paths, null, new Date())).status;
    h = await startHarness({ handlers: { getHostStatus } });
    const res = await h.signedPost(OP, '{}');
    expect(res.status).toBe(200);
    expect(res.json.ok).toBe(true);
    expect(HostStatus.safeParse(res.json.data).success).toBe(true);
  });

  it('accepts an empty body as {}', async () => {
    h = await startHarness({ handlers: { getHostStatus: ok } });
    const res = await h.signedPost(OP, '');
    expect(res.status).toBe(200);
    expect(res.json.data).toEqual({ fine: true });
  });

  it('rejects GET and other paths with 404', async () => {
    h = await startHarness({ handlers: { getHostStatus: ok } });
    const get = await h.send(OP, '', { method: 'GET' });
    expect(get.status).toBe(404);
    expect(get.json.error?.code).toBe('GK_NOT_FOUND');
    for (const path of ['/', '/v1/ops/', '/v1/ops/getHostStatus?x=1', '/v1/ops/get1', '/v1/ops/a/b']) {
      const res = await h.signedPost(path, '{}');
      expect(res.status, path).toBe(404);
      expect(res.json.error?.code, path).toBe('GK_NOT_FOUND');
    }
  });
});
