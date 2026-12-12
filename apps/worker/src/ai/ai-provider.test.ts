import { describe, expect, it } from 'vitest';
import { AiError } from './ai-error.ts';
import { createProvider } from './ai-provider.ts';
import { fakeCompleter } from './fakes.ts';

const good = JSON.stringify({ simple: 'a', technical: 'b', confidence: 'low' });
const input = { title: 't', sample: 's', subject: 'x', lang: 'es' as const };

describe('createProvider', () => {
  it('bad json retries once then gives up', async () => {
    const c = fakeCompleter(['nope', 'still nope']);
    await expect(createProvider(c).explainProblem(input)).rejects.toMatchObject({
      code: 'AI_BAD_OUTPUT',
      usage: { tokensIn: 20, tokensOut: 10 },
    });
    expect(c.calls).toHaveLength(2);
  });

  it('a good answer after one bad one is used, with both calls counted', async () => {
    const c = fakeCompleter(['nope', good]);
    const r = await createProvider(c).explainProblem(input);
    expect(r.value.simple).toBe('a');
    expect(r.usage).toEqual({ tokensIn: 20, tokensOut: 10 });
  });

  it('does not retry when the provider is down', async () => {
    const c = fakeCompleter([new AiError('AI_PROVIDER_DOWN', 'x')]);
    await expect(createProvider(c).explainProblem(input)).rejects.toMatchObject({
      code: 'AI_PROVIDER_DOWN',
    });
    expect(c.calls).toHaveLength(1);
  });

  it('summary is trimmed text; empty is bad output', async () => {
    const ok = await createProvider(fakeCompleter(['  Todo bien.  '])).summarizeDay({
      lang: 'es',
      lines: ['a'],
    });
    expect(ok.value).toBe('Todo bien.');
    await expect(
      createProvider(fakeCompleter(['  '])).summarizeDay({ lang: 'es', lines: ['a'] }),
    ).rejects.toMatchObject({ code: 'AI_BAD_OUTPUT' });
  });
});
