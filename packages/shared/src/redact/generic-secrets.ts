import { type Rule, isMarker, marker } from './apply.ts';

const SECRET_NAME =
  '[\\w.-]*(?:password|passwd|pwd|secret|token|api[_-]?key|private[_-]?key|access[_-]?key)[\\w.-]*';

/** Private key blocks (also when the sample was cut) and `name=value` where the name says secret. */
export const keyValueRules: Rule[] = [
  {
    type: 'private-key',
    pattern:
      /-----BEGIN [A-Z ]*PRIVATE KEY-----(?:[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----|[\s\S]*$)/g,
  },
  {
    type: 'password',
    pattern: new RegExp(`\\b(${SECRET_NAME})(\\s*[:=]\\s*["']?)([^\\s"',;&]+)`, 'gi'),
    build: (_m, name, sep, value) =>
      isMarker(value) ? null : `${name}${sep}${marker('password')}`,
  },
];

/** Last net: what looks like a secret but has no known shape is cut. Run after everything else. */
export const longTokenRules: Rule[] = [
  { type: 'hex', pattern: /(?<![\w])[0-9a-fA-F]{32,}(?![\w])/g },
  {
    type: 'long-token',
    pattern: /(?<![\w+=-])[A-Za-z0-9_+=-]{40,}(?![\w+=-])/g,
    // keep long words and names: a real token mixes letters and digits
    build: (all) => (/\d/.test(all) && /[A-Za-z]/.test(all) ? marker('long-token') : null),
  },
];
