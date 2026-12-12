import { AiError } from './ai-error.ts';
import type { AiProvider, Completer, Explanation, TokenUse } from './ai-types.ts';
import { buildExplainPrompt, buildSummaryPrompt } from './build-prompt.ts';
import { clip, parseExplanation } from './parse-output.ts';

const EXPLAIN_MAX_TOKENS = 1200;
const SUMMARY_MAX_TOKENS = 600;

function add(a: TokenUse, b: TokenUse): TokenUse {
  return { tokensIn: a.tokensIn + b.tokensIn, tokensOut: a.tokensOut + b.tokensOut };
}

/** Turns one raw model caller into a provider: builds the prompt, checks the answer, retries bad JSON once. */
export function createProvider(completer: Completer): AiProvider {
  return {
    name: completer.name,
    model: completer.model,

    async explainProblem(input) {
      const prompt = buildExplainPrompt(input);
      let spent: TokenUse = { tokensIn: 0, tokensOut: 0 };
      for (let attempt = 1; attempt <= 2; attempt++) {
        const out = await completer.complete({
          ...prompt,
          maxTokens: EXPLAIN_MAX_TOKENS,
          json: true,
        });
        spent = add(spent, out.usage);
        try {
          const value: Explanation = parseExplanation(out.text);
          return { value, usage: spent };
        } catch (error) {
          if (!(error instanceof AiError) || error.code !== 'AI_BAD_OUTPUT') throw error;
        }
      }
      throw new AiError('AI_BAD_OUTPUT', `${completer.name} answered badly twice`, {
        usage: spent,
      });
    },

    async summarizeDay(input) {
      const out = await completer.complete({
        ...buildSummaryPrompt(input),
        maxTokens: SUMMARY_MAX_TOKENS,
        json: false,
      });
      const text = clip(out.text.trim());
      if (!text) {
        throw new AiError('AI_BAD_OUTPUT', 'summary is empty', { usage: out.usage });
      }
      return { value: text, usage: out.usage };
    },
  };
}
