import { applyRules, type RedactResult } from './apply.ts';
import { connectionStringRules } from './connection-strings.ts';
import { keyValueRules, longTokenRules } from './generic-secrets.ts';
import { headerRules } from './headers.ts';
import { piiRules } from './pii.ts';
import { tokenRules } from './tokens.ts';

// Order matters: wide shapes first (headers, urls), known tokens, then names, personal data, last net.
const ALL_RULES = [
  ...headerRules,
  ...connectionStringRules,
  ...tokenRules,
  ...keyValueRules,
  ...piiRules,
  ...longTokenRules,
];

/** Removes secrets and personal data before text leaves the house. Safe to run twice. */
export function redactSecrets(text: string): RedactResult {
  return applyRules(text, ALL_RULES);
}
