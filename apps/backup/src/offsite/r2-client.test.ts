import { describe, expect, it } from 'vitest';
import { createR2Client } from './r2-client.ts';
import { testConfig } from '../test-support/fakes.ts';

const cfg = testConfig('/tmp/x').r2;
const listXml = (...keys: string[]): string =>
  `<ListBucketResult>${keys.map((k) => `<Contents><Key>${k}</Key></Contents>`).join('')}</ListBucketResult>`;

function fakeFetch(respond: (req: Request) => Response | Promise<Response>) {
  const seen: Request[] = [];
  const fetchFn = async (input: Request | string | URL, init?: RequestInit): Promise<Response> => {
    const req = input instanceof Request ? input : new Request(input, init);
    seen.push(req);
    return respond(req);
  };
  return { fetchFn, seen };
}

describe('r2 client', () => {
  it('puts a signed object and never sends the secret itself', async () => {
    const { fetchFn, seen } = fakeFetch(() => new Response('', { status: 200 }));
    await createR2Client(cfg, fetchFn).putObject('vigia-2026-12-13.tar.age', Buffer.from('data'));
    const req = seen[0];
    expect(req?.method).toBe('PUT');
    expect(req?.url).toBe('https://acct.r2.example.test/bucket-test/vigia-2026-12-13.tar.age');
    const auth = req?.headers.get('authorization') ?? '';
    expect(auth).toContain('AWS4-HMAC-SHA256');
    expect(auth).toContain('R2_TESTONLY_ID');
    expect(auth).not.toContain('R2_TESTONLY_SECRET');
  });

  it('upload failure maps a bad status to BACKUP_UPLOAD_FAILED', async () => {
    const { fetchFn } = fakeFetch(() => new Response('denied', { status: 403 }));
    await expect(createR2Client(cfg, fetchFn).putObject('k', Buffer.from('x'))).rejects.toMatchObject({
      code: 'BACKUP_UPLOAD_FAILED',
    });
  });

  it('upload failure maps a network error to BACKUP_UPLOAD_FAILED', async () => {
    const fetchFn = async (): Promise<Response> => {
      throw new Error('ECONNRESET');
    };
    await expect(createR2Client(cfg, fetchFn).putObject('k', Buffer.from('x'))).rejects.toMatchObject({
      code: 'BACKUP_UPLOAD_FAILED',
    });
  });

  it('gets the newest object by key', async () => {
    const { fetchFn, seen } = fakeFetch((req) =>
      req.url.includes('list-type=2')
        ? new Response(listXml('vigia-2026-12-11.tar.age', 'vigia-2026-12-13.tar.age', 'vigia-2026-12-12.tar.age'))
        : new Response('latest-bytes'),
    );
    const got = await createR2Client(cfg, fetchFn).getLatestObject('vigia-');
    expect(got.key).toBe('vigia-2026-12-13.tar.age');
    expect(got.body.toString()).toBe('latest-bytes');
    expect(seen[1]?.url).toBe('https://acct.r2.example.test/bucket-test/vigia-2026-12-13.tar.age');
  });

  it('fails with RESTORE_DOWNLOAD_FAILED when the bucket is empty', async () => {
    const { fetchFn } = fakeFetch(() => new Response(listXml()));
    await expect(createR2Client(cfg, fetchFn).getLatestObject('vigia-')).rejects.toMatchObject({
      code: 'RESTORE_DOWNLOAD_FAILED',
    });
  });

  it('fails with RESTORE_DOWNLOAD_FAILED on a bad status or network error', async () => {
    const bad = fakeFetch(() => new Response('', { status: 500 }));
    await expect(createR2Client(cfg, bad.fetchFn).getLatestObject('vigia-')).rejects.toMatchObject({
      code: 'RESTORE_DOWNLOAD_FAILED',
    });
    const down = async (): Promise<Response> => {
      throw new Error('offline');
    };
    await expect(createR2Client(cfg, down).getLatestObject('vigia-')).rejects.toMatchObject({
      code: 'RESTORE_DOWNLOAD_FAILED',
    });
  });
});
