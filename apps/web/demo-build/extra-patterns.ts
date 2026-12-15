import type { LeakPattern } from './leak-patterns.ts';

/** One literal word per line (blank lines and # comments ignored), matched ignoring case. Named extra-1, extra-2... */
export function parseExtraPatterns(text: string): LeakPattern[] {
  const words = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
  return words.map((word, i) => ({
    name: `extra-${String(i + 1)}`,
    regex: new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
  }));
}
