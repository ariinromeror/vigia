import { AiError } from './ai-error.ts';
import type { AiProvider, AiResult, ProviderName, TokenUse } from './ai-types.ts';
import { costCents, type Quota } from './quota.ts';

export interface ChooseDeps {
  /** A provider is present only when Arin saved its key. */
  groq?: AiProvider;
  claude?: AiProvider;
  quota: Quota;
  /** Stores one call's numbers (the database, in the real worker). */
  record(provider: ProviderName, use: TokenUse, cost: number): Promise<void>;
}

export interface Chosen<T> {
  value: T;
  provider: ProviderName;
  model: string;
}

/** Groq first; Claude only when Groq is out of quota or fails and Claude has a key; otherwise an AiError. */
export async function runWithFallback<T>(
  deps: ChooseDeps,
  op: (provider: AiProvider) => Promise<AiResult<T>>,
): Promise<Chosen<T>> {
  const candidates = [deps.groq, deps.claude].filter((p): p is AiProvider => p !== undefined);
  if (candidates.length === 0) throw new AiError('AI_KEY_MISSING', 'no AI key saved');

  let lastError: AiError | undefined;
  for (const provider of candidates) {
    if (!(await deps.quota.allows(provider.name))) {
      lastError ??= new AiError('AI_NO_QUOTA', `${provider.name} has no quota left`);
      continue;
    }
    deps.quota.markCall(provider.name);
    try {
      const result = await op(provider);
      await deps.record(provider.name, result.usage, costCents(provider.name, result.usage));
      return { value: result.value, provider: provider.name, model: provider.model };
    } catch (error) {
      if (!(error instanceof AiError)) throw error;
      if (error.usage) {
        await deps.record(provider.name, error.usage, costCents(provider.name, error.usage));
      }
      lastError = error;
    }
  }
  throw lastError ?? new AiError('AI_NO_QUOTA', 'no provider could be used');
}
