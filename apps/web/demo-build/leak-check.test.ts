// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { findLeaks, formatLeak } from './leak-check.ts';
import type { LeakPattern } from './leak-patterns.ts';

const IP: LeakPattern = { name: 'tailscale-ipv4', regex: /100\.76\.24\.46/g };
const WORD: LeakPattern = { name: 'word', regex: /secretword/gi };

describe('findLeaks', () => {
  it('reports path, pattern name and index', () => {
    const leaks = findLeaks([{ path: 'a/b.js', text: 'xx 100.76.24.46 yy' }], [IP]);
    expect(leaks).toEqual([{ path: 'a/b.js', pattern: 'tailscale-ipv4', index: 3 }]);
  });
  it('clean text gives no leaks', () => {
    expect(findLeaks([{ path: 'a.js', text: 'nothing here' }], [IP, WORD])).toEqual([]);
  });
  it('leak report never contains the matched text', () => {
    const leaks = findLeaks([{ path: 'a.js', text: 'see 100.76.24.46' }], [IP]);
    expect(leaks).toHaveLength(1);
    expect(leaks.map(formatLeak).join('\n')).not.toContain('100.76.24.46');
    expect(JSON.stringify(leaks)).not.toContain('100.76.24.46');
  });
  it('formats as DEMO_LEAK_FOUND: path (pattern) at index', () => {
    expect(formatLeak({ path: 'x/y.html', pattern: 'word', index: 7 })).toBe('DEMO_LEAK_FOUND: x/y.html (word) at 7');
  });
  it('finds several matches in several files', () => {
    const files = [
      { path: 'one.js', text: 'SecretWord and 100.76.24.46 and secretword' },
      { path: 'two.css', text: 'clean' },
      { path: 'three.json', text: '100.76.24.46' },
    ];
    const leaks = findLeaks(files, [IP, WORD]);
    expect(leaks).toHaveLength(4);
    expect(leaks.filter((l) => l.path === 'one.js')).toHaveLength(3);
    expect(leaks.some((l) => l.path === 'two.css')).toBe(false);
  });
  it('does not keep state between files for global patterns', () => {
    const files = [{ path: 'a.js', text: 'secretword' }, { path: 'b.js', text: 'secretword' }];
    expect(findLeaks(files, [WORD])).toHaveLength(2);
  });
});
