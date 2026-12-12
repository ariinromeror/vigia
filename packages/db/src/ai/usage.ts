import { and, eq, gte, lt, sql } from 'drizzle-orm';
import type { Db } from '../client.ts';
import { aiUsage } from '../schema/ai.ts';

export interface Usage {
  calls: number;
  tokensIn: number;
  tokensOut: number;
  costCents: number;
}

/** Adds one call's numbers to the day of that provider (creates the row the first time). */
export async function addUsage(
  db: Db,
  serverId: string,
  day: string,
  provider: string,
  use: Usage,
): Promise<void> {
  await db
    .insert(aiUsage)
    .values({ serverId, day, provider, ...use })
    .onConflictDoUpdate({
      target: [aiUsage.serverId, aiUsage.day, aiUsage.provider],
      set: {
        calls: sql`${aiUsage.calls} + ${use.calls}`,
        tokensIn: sql`${aiUsage.tokensIn} + ${use.tokensIn}`,
        tokensOut: sql`${aiUsage.tokensOut} + ${use.tokensOut}`,
        costCents: sql`${aiUsage.costCents} + ${use.costCents}`,
      },
    });
}

export async function getUsageForDay(
  db: Db,
  serverId: string,
  day: string,
  provider: string,
): Promise<Usage> {
  const [row] = await db
    .select({
      calls: aiUsage.calls,
      tokensIn: aiUsage.tokensIn,
      tokensOut: aiUsage.tokensOut,
      costCents: aiUsage.costCents,
    })
    .from(aiUsage)
    .where(
      and(eq(aiUsage.serverId, serverId), eq(aiUsage.day, day), eq(aiUsage.provider, provider)),
    );
  return row ?? { calls: 0, tokensIn: 0, tokensOut: 0, costCents: 0 };
}

/** Total cost in cents for a month given as «YYYY-MM» (used by the monthly spend cap). */
export async function getUsageForMonth(
  db: Db,
  serverId: string,
  month: string,
  provider: string,
): Promise<number> {
  const [year, mon] = month.split('-').map(Number) as [number, number];
  const next =
    mon === 12 ? `${String(year + 1)}-01` : `${String(year)}-${String(mon + 1).padStart(2, '0')}`;
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${aiUsage.costCents}), 0)::int` })
    .from(aiUsage)
    .where(
      and(
        eq(aiUsage.serverId, serverId),
        eq(aiUsage.provider, provider),
        gte(aiUsage.day, `${month}-01`),
        lt(aiUsage.day, `${next}-01`),
      ),
    );
  return row?.total ?? 0;
}
