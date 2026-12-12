import { AiError } from './ai-error.ts';
import type { AiProvider, Completer, CompletionRequest, Explanation } from './ai-types.ts';

/** Test helper: answers from a list (a string is the text, an Error is thrown). No network. */
export function fakeCompleter(
  answers: (string | Error)[],
): Completer & { calls: CompletionRequest[] } {
  const calls: CompletionRequest[] = [];
  return {
    name: 'groq',
    model: 'fake',
    calls,
    complete(req) {
      calls.push(req);
      const next = answers[calls.length - 1] ?? 'x';
      if (next instanceof Error) return Promise.reject(next);
      return Promise.resolve({ text: next, usage: { tokensIn: 10, tokensOut: 5 } });
    },
  };
}

const EXPLANATION: Explanation = { simple: 's', technical: 't', confidence: 'medium' };

/** Test helper: a whole provider that answers fine, or fails with the given code. */
export function fakeProvider(
  name: 'groq' | 'claude',
  fail?: 'AI_PROVIDER_DOWN' | 'AI_BAD_OUTPUT' | 'AI_NO_QUOTA',
): AiProvider & { calls: number } {
  const p = {
    name,
    model: `${name}-fake`,
    calls: 0,
    explainProblem() {
      p.calls += 1;
      if (fail) return Promise.reject(new AiError(fail, 'fake failure'));
      return Promise.resolve({ value: EXPLANATION, usage: { tokensIn: 100, tokensOut: 50 } });
    },
    summarizeDay() {
      p.calls += 1;
      if (fail) return Promise.reject(new AiError(fail, 'fake failure'));
      return Promise.resolve({ value: 'resumen', usage: { tokensIn: 100, tokensOut: 50 } });
    },
  };
  return p;
}
