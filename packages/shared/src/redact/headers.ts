import { type Rule, isMarker, marker } from './apply.ts';

function headerRule(type: string, names: string): Rule {
  return {
    type,
    pattern: new RegExp(`\\b(${names})(["']?\\s*[:=]\\s*["']?)([^\\r\\n"']+)`, 'gi'),
    build: (_m, name, sep, value) => (isMarker(value) ? null : `${name}${sep}${marker(type)}`),
  };
}

/** Header values are replaced whole; the header name stays so the log still reads. */
export const headerRules: Rule[] = [
  headerRule('auth-header', 'proxy-authorization|authorization|x-api-key'),
  headerRule('cookie-header', 'set-cookie|cookie'),
];
