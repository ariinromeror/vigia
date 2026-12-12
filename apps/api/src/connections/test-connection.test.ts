import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProbeError, httpProbe } from './test-connection.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

const answer = (status: number) => vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status }));
const kindOf = async (p: Promise<void>) => ((await p.catch((e: unknown) => e)) as ProbeError).kind;

describe('httpProbe', () => {
  it('accepts a 200 and sends the key only as a header', async () => {
    answer(200);
    await httpProbe('groq', 'gsk_TESTONLY_x');
    const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
    expect(url as string).not.toContain('TESTONLY');
    expect((init?.headers as Record<string, string>).authorization).toBe('Bearer gsk_TESTONLY_x');
  });

  it('claude uses its own header and version', async () => {
    answer(200);
    await httpProbe('claude', 'sk-ant-TESTONLY');
    const init = vi.mocked(fetch).mock.calls[0]?.[1];
    expect(init?.headers).toMatchObject({ 'x-api-key': 'sk-ant-TESTONLY', 'anthropic-version': '2023-06-01' });
  });

  it('401 is rejected', async () => {
    answer(401);
    expect(await kindOf(httpProbe('groq', 'gsk_TESTONLY_x'))).toBe('rejected');
  });

  it('500 is unreachable', async () => {
    answer(500);
    expect(await kindOf(httpProbe('groq', 'gsk_TESTONLY_x'))).toBe('unreachable');
  });

  it('a timeout is named timeout', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Object.assign(new Error('t'), { name: 'TimeoutError' })));
    expect(await kindOf(httpProbe('groq', 'gsk_TESTONLY_x'))).toBe('timeout');
  });

  it('a network failure never leaks the key in its message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('boom gsk_TESTONLY_x')));
    const err = (await httpProbe('groq', 'gsk_TESTONLY_x').catch((e: unknown) => e)) as ProbeError;
    expect(err.message).not.toContain('TESTONLY');
  });
});
