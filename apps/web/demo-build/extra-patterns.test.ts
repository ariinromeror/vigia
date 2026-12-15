// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { parseExtraPatterns } from './extra-patterns.ts';
import { findLeaks } from './leak-check.ts';

describe('parseExtraPatterns', () => {
  it('ignores blank lines and # comments, names them extra-1, extra-2', () => {
    const patterns = parseExtraPatterns('# machines\n\nfoo\n   \n#bar\nbaz\n');
    expect(patterns.map((p) => p.name)).toEqual(['extra-1', 'extra-2']);
  });
  it('matches literally (regex characters are escaped) and ignoring case', () => {
    const leaks = findLeaks([{ path: 'f.js', text: 'A.B+C aXb+c' }], parseExtraPatterns('a.b+c'));
    expect(leaks).toEqual([{ path: 'f.js', pattern: 'extra-1', index: 0 }]);
  });
  it('returns nothing for an empty file', () => {
    expect(parseExtraPatterns('')).toEqual([]);
  });
  it('extra patterns file adds machine names', () => {
    const patterns = parseExtraPatterns('my-fake-laptop\n');
    const leaks = findLeaks([{ path: 'x.js', text: 'host: My-Fake-Laptop' }], patterns);
    expect(leaks).toEqual([{ path: 'x.js', pattern: 'extra-1', index: 6 }]);
    expect(JSON.stringify(leaks)).not.toContain('fake');
  });
});
