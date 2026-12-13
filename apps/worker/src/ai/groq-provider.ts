import { z } from 'zod';
import { AiError } from './ai-error.ts';
import type { Completer } from './ai-types.ts';

const URL = 'https://api.groq.com/openai/v1/chat/completions';
// Groq retired llama-3.3-70b-versatile on 2026-08-16; this is the replacement it recommends. Change here if retired.
export const GROQ_MODEL = 'openai/gpt-oss-120b';
const TIMEOUT_MS = 20_000;

const Reply = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })),
  usage: z.object({ prompt_tokens: z.number(), completion_tokens: z.number() }).optional(),
});

export interface GroqOptions {
  apiKey: string;
  fetchFn?: typeof fetch;
  model?: string;
}

/** One HTTPS call to Groq. The key goes only in the header and never in an error message. */
export function createGroqCompleter(options: GroqOptions): Completer {
  const fetchFn = options.fetchFn ?? fetch;
  const model = options.model ?? GROQ_MODEL;
  return {
    name: 'groq',
    model,
    async complete(req) {
      const body = {
        model,
        messages: [
          { role: 'system', content: req.system },
          { role: 'user', content: req.user },
        ],
        max_tokens: req.maxTokens,
        temperature: 0.2,
        ...(req.json ? { response_format: { type: 'json_object' } } : {}),
      };
      let res: Response;
      try {
        res = await fetchFn(URL, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${options.apiKey}`,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch (error) {
        const why = error instanceof Error ? error.name : 'unknown';
        throw new AiError('AI_PROVIDER_DOWN', `groq request failed (${why})`);
      }
      if (res.status === 429) throw new AiError('AI_NO_QUOTA', 'groq rate limit reached');
      if (res.status === 401 || res.status === 403) {
        throw new AiError('AI_KEY_MISSING', 'groq rejected the key');
      }
      if (!res.ok) throw new AiError('AI_PROVIDER_DOWN', `groq answered ${String(res.status)}`);
      const parsed = Reply.safeParse(await res.json().catch(() => null));
      const text = parsed.success ? parsed.data.choices[0]?.message.content : null;
      if (!parsed.success || !text) throw new AiError('AI_BAD_OUTPUT', 'groq answer has no text');
      const u = parsed.data.usage;
      return {
        text,
        usage: { tokensIn: u?.prompt_tokens ?? 0, tokensOut: u?.completion_tokens ?? 0 },
      };
    },
  };
}
