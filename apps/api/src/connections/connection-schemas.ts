import { z } from 'zod';

export const ProviderSchema = z.enum(['groq', 'claude']);
export type Provider = z.infer<typeof ProviderSchema>;

const PREFIX: Record<Provider, string> = { groq: 'gsk_', claude: 'sk-ant-' };

/** Shape check only: right prefix, no spaces, sane length. Whether it works is the test button's job. */
export function isKeyShapeValid(provider: Provider, key: string): boolean {
  return key.startsWith(PREFIX[provider]) && key.length >= 20 && key.length <= 300 && !/\s/.test(key);
}

export const CodeSchema = z.string().regex(/^\d{6}$/);

export const SaveBodySchema = z.object({ key: z.string().min(1).max(500), code: CodeSchema }).strict();
export const DeleteBodySchema = z.object({ code: CodeSchema }).strict();
