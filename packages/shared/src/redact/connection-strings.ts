import { type Rule, isMarker, marker } from './apply.ts';

/** Passwords inside `scheme://user:password@host` urls. */
export const connectionStringRules: Rule[] = [
  {
    type: 'connection-string',
    pattern: /\b([a-z][a-z0-9+.-]*:\/\/[^\s:@/]*:)([^\s@/]+)(@)/gi,
    build: (_m, head, password, at) =>
      isMarker(password) ? null : `${head}${marker('connection-string')}${at}`,
  },
];
