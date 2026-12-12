import { type Rule, marker } from './apply.ts';

/** Known token shapes: github, groq, sk-, jwt and bearer. */
export const tokenRules: Rule[] = [
  {
    type: 'github-token',
    pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g,
  },
  { type: 'groq-key', pattern: /\bgsk_[A-Za-z0-9]{8,}/g },
  { type: 'api-key', pattern: /\bsk-[A-Za-z0-9_-]{16,}/g },
  { type: 'jwt', pattern: /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]*/g },
  {
    type: 'bearer',
    pattern: /\b(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi,
    // a marker starts with "[", so this pattern never matches an already redacted value
    build: (_m, prefix) => `${prefix}${marker('bearer')}`,
  },
];
