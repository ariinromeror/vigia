import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { createClaudeCompleter, type ClaudeClient } from './claude-provider.ts';

const req = { system: 'sys', user: 'usr', maxTokens: 500, json: true };

function client(result: unknown): ClaudeClient & { last?: Record<string, unknown> } {
  const c: ClaudeClient & { last?: Record<string, unknown> } = {
    messages: {
      create(params) {
        c.last = params as unknown as Record<string, unknown>;
        if (result instanceof Error) return Promise.reject(result);
        return Promise.resolve(result as Anthropic.Message);
      },
    },
  };
  return c;
}

const message = {
  stop_reason: 'end_turn',
  content: [{ type: 'text', text: '{"a":1}' }],
  usage: { input_tokens: 9, output_tokens: 4 },
};

describe('createClaudeCompleter', () => {
  it('sends no tool fields and returns text and tokens', async () => {
    const c = client(message);
    const out = await createClaudeCompleter({ client: c }).complete(req);
    expect(out).toEqual({ text: '{"a":1}', usage: { tokensIn: 9, tokensOut: 4 } });
    expect(c.last).not.toHaveProperty('tools');
    expect(c.last).not.toHaveProperty('tool_choice');
    expect(c.last).toMatchObject({ model: 'claude-haiku-5-5', max_tokens: 500 });
  });

  it('a refusal is AI_BAD_OUTPUT', async () => {
    const c = client({ ...message, stop_reason: 'refusal', content: [] });
    await expect(createClaudeCompleter({ client: c }).complete(req)).rejects.toMatchObject({
      code: 'AI_BAD_OUTPUT',
    });
  });

  it('other errors are AI_PROVIDER_DOWN', async () => {
    const c = client(new Error('network'));
    await expect(createClaudeCompleter({ client: c }).complete(req)).rejects.toMatchObject({
      code: 'AI_PROVIDER_DOWN',
    });
  });
});
