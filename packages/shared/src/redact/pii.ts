import type { Rule } from './apply.ts';

const HEX = '[0-9a-fA-F]{1,4}';
// IPv6 must be the full form or use "::", so a time like 12:30:45 is not taken for one.
const IPV6 =
  `(?<![\\w:])(?:(?:${HEX}:){7}${HEX}` +
  `|(?:${HEX}:){1,7}:(?:${HEX}(?::${HEX}){0,6})?` +
  `|::(?:${HEX}:){0,6}${HEX})(?![\\w:])`;

/** Personal data and places: emails, ip addresses, env file paths. */
export const piiRules: Rule[] = [
  { type: 'env-path', pattern: /(?<!\w)(?:[~.\w/-]*\/)?\.env(?:\.[\w-]+)?(?![\w])/g },
  { type: 'email', pattern: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g },
  { type: 'ip', pattern: /(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?![\w.]*\w)/g },
  { type: 'ip', pattern: new RegExp(IPV6, 'g') },
];
