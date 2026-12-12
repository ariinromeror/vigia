export type Lang = 'es' | 'en';
export type ProviderName = 'groq' | 'claude';

export interface ExplainInput {
  title: string;
  sample: string;
  subject: string;
  lang: Lang;
}

/** One short line per problem of the day, already plain facts (no raw logs). */
export interface DaySummaryInput {
  lang: Lang;
  lines: string[];
}

export interface Explanation {
  simple: string;
  technical: string;
  confidence: 'low' | 'medium' | 'high';
}

export interface TokenUse {
  tokensIn: number;
  tokensOut: number;
}

export interface AiResult<T> {
  value: T;
  usage: TokenUse;
}

/** What the rest of the worker talks to. Both Groq and Claude end up behind this. */
export interface AiProvider {
  name: ProviderName;
  model: string;
  explainProblem(input: ExplainInput): Promise<AiResult<Explanation>>;
  summarizeDay(input: DaySummaryInput): Promise<AiResult<string>>;
}

export interface CompletionRequest {
  system: string;
  user: string;
  maxTokens: number;
  /** Ask the model for a JSON object (explain) or plain text (summary). */
  json: boolean;
}

/** One raw call to a model. No tools, no tool choice: the request has only these fields. */
export interface Completer {
  name: ProviderName;
  model: string;
  complete(req: CompletionRequest): Promise<{ text: string; usage: TokenUse }>;
}
