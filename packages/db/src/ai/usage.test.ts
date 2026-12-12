import { afterEach, describe, expect, it } from 'vitest';
import { closeCurrent, setup } from '../alerts/test-fixture.ts';
import { addUsage, getUsageForDay, getUsageForMonth } from './usage.ts';

afterEach(closeCurrent);
const use = { calls: 1, tokensIn: 100, tokensOut: 50, costCents: 2 };

describe('ai usage', () => {
  it('sums calls of the same day and provider', async () => {
    const { d, serverId } = await setup();
    await addUsage(d, serverId, '2026-12-13', 'groq', use);
    await addUsage(d, serverId, '2026-12-13', 'groq', use);
    expect(await getUsageForDay(d, serverId, '2026-12-13', 'groq')).toEqual({
      calls: 2,
      tokensIn: 200,
      tokensOut: 100,
      costCents: 4,
    });
  });

  it('keeps providers and days apart', async () => {
    const { d, serverId } = await setup();
    await addUsage(d, serverId, '2026-12-13', 'groq', use);
    await addUsage(d, serverId, '2026-12-14', 'groq', use);
    await addUsage(d, serverId, '2026-12-13', 'claude', use);
    expect((await getUsageForDay(d, serverId, '2026-12-13', 'groq')).calls).toBe(1);
    expect((await getUsageForDay(d, serverId, '2026-12-15', 'groq')).calls).toBe(0);
  });

  it('adds the cost of a whole month', async () => {
    const { d, serverId } = await setup();
    await addUsage(d, serverId, '2026-12-01', 'claude', { ...use, costCents: 30 });
    await addUsage(d, serverId, '2026-12-20', 'claude', { ...use, costCents: 12 });
    await addUsage(d, serverId, '2026-11-30', 'claude', { ...use, costCents: 99 });
    expect(await getUsageForMonth(d, serverId, '2026-12', 'claude')).toBe(42);
  });
});
