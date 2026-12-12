import Anthropic from '@anthropic-ai/sdk';
import { AiError } from './ai-error.ts';
import type { Completer } from './ai-types.ts';

// Cheapest current model (claude-api skill, 2026-12-13): $0.10 / $0.50 per 1M tokens. See quota.ts prices.
export const CLAUDE_MODEL = 'claude-haiku-5-5';

/** The only part of the SDK client we use; tests pass a fake. */
export interface ClaudeClient {
  messages: {
    create(params: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message>;
  };
}

export interface ClaudeOptions {
  apiKey?: string;
  client?: ClaudeClient;
  model?: string;
}

/** One call to Claude, used only as a backup. No tools, no tool choice, low effort. */
export function createClaudeCompleter(options: ClaudeOptions): Completer {
  const client = options.client ?? new Anthropic({ apiKey: options.apiKey, maxRetries: 1 });
  const model = options.model ?? CLAUDE_MODEL;
  return {
    name: 'claude',
    model,
    async complete(req) {
      let message: Anthropic.Message;
      try {
        message = await client.messages.create({
          model,
          max_tokens: req.maxTokens,
          output_config: { effort: 'low' },
          system: req.system,
          messages: [{ role: 'user', content: req.user }],
        });
      } catch (error) {
        if (error instanceof Anthropic.RateLimitError) {
          throw new AiError('AI_NO_QUOTA', 'claude rate limit reached');
        }
        if (error instanceof Anthropic.AuthenticationError) {
          throw new AiError('AI_KEY_MISSING', 'claude rejected the key');
        }
        throw new AiError('AI_PROVIDER_DOWN', 'claude request failed');
      }
      const usage = {
        tokensIn: message.usage.input_tokens,
        tokensOut: message.usage.output_tokens,
      };
      if (message.stop_reason === 'refusal') {
        throw new AiError('AI_BAD_OUTPUT', 'claude refused', { usage });
      }
      const text = message.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
      return { text, usage };
    },
  };
}
