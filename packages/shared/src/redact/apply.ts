export type RedactResult = { text: string; found: string[] };

/** Receives the whole match and the capture groups. Return null to leave the match alone. */
export type Rule = {
  type: string;
  pattern: RegExp; // must have the g flag
  build?: (match: string, g1: string, g2: string, g3: string) => string | null;
};

export const MARKER_PREFIX = '[REDACTADO';

export function marker(type: string): string {
  return `${MARKER_PREFIX}:${type}]`;
}

export function isMarker(value: string): boolean {
  return value.startsWith(MARKER_PREFIX);
}

/** Runs the rules in order; `found` lists each kind once, in the order the rules ran. */
export function applyRules(input: string, rules: Rule[]): RedactResult {
  const found: string[] = [];
  let text = input;
  for (const rule of rules) {
    text = text.replace(rule.pattern, (...args) => {
      // a rule with `build` has the groups it needs; the others never read them
      const [match, g1, g2, g3] = args as [string, string, string, string];
      const replacement = rule.build ? rule.build(match, g1, g2, g3) : marker(rule.type);
      if (replacement === null) return match;
      if (!found.includes(rule.type)) found.push(rule.type);
      return replacement;
    });
  }
  return { text, found };
}
