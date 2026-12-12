import { addUsage, getUsageForDay, getUsageForMonth, readConnectionKey } from '@vigia/db';
import type { Db } from '@vigia/db';
import { createProvider } from '../ai-provider.ts';
import type { ProviderName } from '../ai-types.ts';
import { createClaudeCompleter } from '../claude-provider.ts';
import { runWithFallback } from '../choose-provider.ts';
import { createGroqCompleter } from '../groq-provider.ts';
import { DEFAULT_LIMITS, Quota } from '../quota.ts';
import type { RunAi } from './explain-job.ts';

export interface RuntimeOptions {
  db: Db;
  serverId: string;
  masterKey: Buffer;
  now: () => Date;
}

/** The real `RunAi`: reads the saved keys on every call (so a new key works at once) and counts usage in the database. */
export function createRunAi(options: RuntimeOptions): RunAi {
  const { db, serverId, masterKey, now } = options;
  const day = (): string => now().toISOString().slice(0, 10);
  const quota = new Quota(
    DEFAULT_LIMITS,
    {
      callsToday: async (p) => (await getUsageForDay(db, serverId, day(), p)).calls,
      monthCostCents: (p) => getUsageForMonth(db, serverId, day().slice(0, 7), p),
    },
    () => now().getTime(),
  );
  const record = async (
    provider: ProviderName,
    use: { tokensIn: number; tokensOut: number },
    cost: number,
  ) => {
    await addUsage(db, serverId, day(), provider, { calls: 1, ...use, costCents: cost });
  };
  return async (op) => {
    const groqKey = await readConnectionKey(db, serverId, 'groq', masterKey);
    const claudeKey = await readConnectionKey(db, serverId, 'claude', masterKey);
    return runWithFallback(
      {
        ...(groqKey ? { groq: createProvider(createGroqCompleter({ apiKey: groqKey })) } : {}),
        ...(claudeKey
          ? { claude: createProvider(createClaudeCompleter({ apiKey: claudeKey })) }
          : {}),
        quota,
        record,
      },
      op,
    );
  };
}
