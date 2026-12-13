import { redactSecrets } from '@vigia/shared';
import { getExplanation, saveExplanation } from '@vigia/db';
import type { Db } from '@vigia/db';
import { AiError } from '../ai-error.ts';
import type { AiProvider, AiResult, Lang } from '../ai-types.ts';
import type { Chosen } from '../choose-provider.ts';

/** Runs one operation on the best provider (the real one is `runWithFallback` with the saved keys). */
export type RunAi = <T>(op: (provider: AiProvider) => Promise<AiResult<T>>) => Promise<Chosen<T>>;

export interface ExplainDeps {
  db: Db;
  serverId: string;
  now: Date;
  run: RunAi;
  log: (message: string) => void;
}

/** Only these three fields ever leave the house: notes and raw events are not here on purpose. */
export interface ExplainTarget {
  fingerprint: string;
  title: string;
  sample: string;
  subject: string | null;
}

export type ExplainOutcome = 'ready' | 'cached' | 'no-quota' | 'off' | 'failed';

const clean = (text: string): string => redactSecrets(text).text;

/** Explains one problem in one language, once. Never throws: a failure only leaves it unexplained. */
export async function explainOne(
  deps: ExplainDeps,
  target: ExplainTarget,
  lang: Lang,
): Promise<ExplainOutcome> {
  const { db, serverId } = deps;
  try {
    if (await getExplanation(db, serverId, target.fingerprint, lang)) return 'cached';
    const input = {
      title: clean(target.title),
      sample: clean(target.sample),
      subject: clean(target.subject ?? ''),
      lang,
    };
    const answer = await deps.run((provider) => provider.explainProblem(input));
    await saveExplanation(
      db,
      serverId,
      {
        fingerprint: target.fingerprint,
        lang,
        ...answer.value,
        provider: answer.provider,
        model: answer.model,
      },
      deps.now,
    );
    return 'ready';
  } catch (error) {
    if (error instanceof AiError) {
      if (error.code === 'AI_NO_QUOTA') return 'no-quota';
      if (error.code === 'AI_KEY_MISSING') return 'off';
      deps.log(`worker: EXPLAIN_FAILED ${error.code} (${error.message})`);
      return 'failed';
    }
    deps.log(`worker: EXPLAIN_FAILED ${error instanceof Error ? error.name : 'error'}`);
    return 'failed';
  }
}
