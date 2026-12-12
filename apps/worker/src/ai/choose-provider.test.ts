import { describe, expect, it } from 'vitest';
import type { AiProvider } from './ai-types.ts';
import { runWithFallback, type ChooseDeps } from './choose-provider.ts';
import { fakeProvider } from './fakes.ts';
import { Quota } from './quota.ts';

const input = { title: 't', sample: 's', subject: 'x', lang: 'es' as const };
const limits = { groqPerMinute: 10, groqPerDay: 10, claudeMonthlyCapCents: 500 };

function deps(over: Partial<ChooseDeps> & { month?: number; day?: number } = {}) {
  const recorded: { provider: string; cost: number }[] = [];
  const d: ChooseDeps = {
    quota: new Quota(
      limits,
      {
        callsToday: () => Promise.resolve(over.day ?? 0),
        monthCostCents: () => Promise.resolve(over.month ?? 0),
      },
      () => 0,
    ),
    record: (provider, _use, cost) => {
      recorded.push({ provider, cost });
      return Promise.resolve();
    },
    ...over,
  };
  return { d, recorded };
}
const explain = (p: AiProvider) => p.explainProblem(input);

describe('runWithFallback', () => {
  it('uses groq first and never touches claude when groq works', async () => {
    const groq = fakeProvider('groq');
    const claude = fakeProvider('claude');
    const { d, recorded } = deps({ groq, claude });
    const r = await runWithFallback(d, explain);
    expect(r.provider).toBe('groq');
    expect(claude.calls).toBe(0);
    expect(recorded).toEqual([{ provider: 'groq', cost: 0 }]);
  });

  it('claude only when groq fails and key exists', async () => {
    const claude = fakeProvider('claude');
    const { d, recorded } = deps({ groq: fakeProvider('groq', 'AI_PROVIDER_DOWN'), claude });
    expect((await runWithFallback(d, explain)).provider).toBe('claude');
    expect(recorded.at(-1)?.cost).toBe(1);
    // same failure without a claude key: no fallback
    const { d: d2 } = deps({ groq: fakeProvider('groq', 'AI_PROVIDER_DOWN') });
    await expect(runWithFallback(d2, explain)).rejects.toMatchObject({ code: 'AI_PROVIDER_DOWN' });
  });

  it('claude takes over when groq has no quota, without calling groq', async () => {
    const groq = fakeProvider('groq');
    const { d } = deps({ groq, claude: fakeProvider('claude'), day: 10 });
    expect((await runWithFallback(d, explain)).provider).toBe('claude');
    expect(groq.calls).toBe(0);
  });

  it('no quota leaves problem without explanation', async () => {
    const groq = fakeProvider('groq');
    const { d } = deps({ groq, day: 10 });
    await expect(runWithFallback(d, explain)).rejects.toMatchObject({ code: 'AI_NO_QUOTA' });
    expect(groq.calls).toBe(0);
  });

  it('spend cap blocks calls', async () => {
    const claude = fakeProvider('claude');
    const { d } = deps({ claude, month: 500 });
    await expect(runWithFallback(d, explain)).rejects.toMatchObject({ code: 'AI_NO_QUOTA' });
    expect(claude.calls).toBe(0);
  });

  it('no providers at all is AI_KEY_MISSING', async () => {
    await expect(runWithFallback(deps().d, explain)).rejects.toMatchObject({
      code: 'AI_KEY_MISSING',
    });
  });
});
