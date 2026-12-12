import type { TokenUse } from './ai-types.ts';

export type AiErrorCode = 'AI_NO_QUOTA' | 'AI_BAD_OUTPUT' | 'AI_PROVIDER_DOWN' | 'AI_KEY_MISSING';

/** The AI could not give an answer; code says why. Callers leave the problem without explanation. */
export class AiError extends Error {
  override name = 'AiError';
  readonly code: AiErrorCode;
  /** Tokens already spent before the failure, so the quota still counts them. */
  usage?: TokenUse;

  constructor(code: AiErrorCode, message: string, options?: ErrorOptions & { usage?: TokenUse }) {
    super(message, options);
    this.code = code;
    if (options?.usage) this.usage = options.usage;
  }
}
