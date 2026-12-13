import { describe, expect, it } from 'vitest';
import { GROQ_MODEL, createGroqCompleter } from './groq-provider.ts';

const KEY = 'gsk_TESTONLYfakefakefakefakefake';
const req = { system: 'sys', user: 'usr', maxTokens: 500, json: true };

function reply(status: number, body: unknown): typeof fetch {
  return () => Promise.resolve(new Response(JSON.stringify(body), { status }));
}

describe('createGroqCompleter', () => {
  it('uses a model Groq still serves (llama-3.3-70b-versatile was shut down 2026-08-16)', () => {
    expect(GROQ_MODEL).toBe('openai/gpt-oss-120b');
  });

  it('sends no tool fields and puts the key only in the header', async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const fetchFn = ((url: string, init: RequestInit) => {
      seen = { url, init };
      return Promise.resolve(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: '{"a":1}' } }],
            usage: { prompt_tokens: 7, completion_tokens: 3 },
          }),
        ),
      );
    }) as typeof fetch;
    const out = await createGroqCompleter({ apiKey: KEY, fetchFn }).complete(req);
    expect(out).toEqual({ text: '{"a":1}', usage: { tokensIn: 7, tokensOut: 3 } });
    expect(seen?.url).toBe('https://api.groq.com/openai/v1/chat/completions');
    const body = JSON.parse(seen?.init.body as string) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(
      ['max_tokens', 'messages', 'model', 'response_format', 'temperature'].sort(),
    );
    expect(JSON.stringify(body)).not.toContain(KEY);
  });

  it('maps 429 to AI_NO_QUOTA, 401 to AI_KEY_MISSING, 500 to AI_PROVIDER_DOWN', async () => {
    for (const [status, code] of [
      [429, 'AI_NO_QUOTA'],
      [401, 'AI_KEY_MISSING'],
      [500, 'AI_PROVIDER_DOWN'],
    ] as const) {
      const c = createGroqCompleter({ apiKey: KEY, fetchFn: reply(status, {}) });
      await expect(c.complete(req)).rejects.toMatchObject({ code });
    }
  });

  it('a network failure is AI_PROVIDER_DOWN and never shows the key', async () => {
    const fetchFn = (() => Promise.reject(new Error(`boom ${KEY}`))) as typeof fetch;
    const err = await createGroqCompleter({ apiKey: KEY, fetchFn })
      .complete(req)
      .then(
        () => new Error('expected a failure'),
        (e: unknown) => e as Error,
      );
    expect(err).toMatchObject({ code: 'AI_PROVIDER_DOWN' });
    expect(err.message).not.toContain(KEY);
  });

  it('an answer without text is AI_BAD_OUTPUT', async () => {
    const c = createGroqCompleter({ apiKey: KEY, fetchFn: reply(200, { choices: [] }) });
    await expect(c.complete(req)).rejects.toMatchObject({ code: 'AI_BAD_OUTPUT' });
  });
});
