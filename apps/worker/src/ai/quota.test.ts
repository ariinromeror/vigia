import { describe, expect, it } from 'vitest';
import { costCents, Quota, type UsageSource } from './quota.ts';

const limits = { groqPerMinute: 2, groqPerDay: 5, claudeMonthlyCapCents: 500 };

function usage(over: Partial<{ day: number; month: number }> = {}): UsageSource {
  return {
    callsToday: () => Promise.resolve(over.day ?? 0),
    monthCostCents: () => Promise.resolve(over.month ?? 0),
  };
}

describe('Quota', () => {
  it('blocks groq after the per-minute limit and frees it a minute later', async () => {
    let now = 0;
    const q = new Quota(limits, usage(), () => now);
    expect(await q.allows('groq')).toBe(true);
    q.markCall('groq');
    q.markCall('groq');
    expect(await q.allows('groq')).toBe(false);
    now = 61_000;
    expect(await q.allows('groq')).toBe(true);
  });

  it('blocks groq when today is full', async () => {
    const q = new Quota(limits, usage({ day: 5 }), () => 0);
    expect(await q.allows('groq')).toBe(false);
  });

  it('spend cap blocks calls', async () => {
    expect(await new Quota(limits, usage({ month: 499 }), () => 0).allows('claude')).toBe(true);
    expect(await new Quota(limits, usage({ month: 500 }), () => 0).allows('claude')).toBe(false);
  });
});

describe('costCents', () => {
  it('groq is free', () => {
    expect(costCents('groq', { tokensIn: 1e6, tokensOut: 1e6 })).toBe(0);
  });
  it('claude costs from the price table and never rounds a real call to zero', () => {
    expect(costCents('claude', { tokensIn: 1e6, tokensOut: 0 })).toBe(10);
    expect(costCents('claude', { tokensIn: 0, tokensOut: 1e6 })).toBe(50);
    expect(costCents('claude', { tokensIn: 10, tokensOut: 5 })).toBe(1);
    expect(costCents('claude', { tokensIn: 0, tokensOut: 0 })).toBe(0);
  });
});
