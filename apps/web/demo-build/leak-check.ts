import type { LeakPattern } from './leak-patterns.ts';

export interface Leak {
  path: string;
  pattern: string;
  index: number;
}

/** Finds every pattern match. Reports where, never what: the matched text is not kept. */
export function findLeaks(files: { path: string; text: string }[], patterns: LeakPattern[]): Leak[] {
  const leaks: Leak[] = [];
  for (const file of files) {
    for (const pattern of patterns) {
      const flags = pattern.regex.flags.includes('g') ? pattern.regex.flags : `${pattern.regex.flags}g`;
      for (const match of file.text.matchAll(new RegExp(pattern.regex.source, flags))) {
        leaks.push({ path: file.path, pattern: pattern.name, index: match.index });
      }
    }
  }
  return leaks;
}

export function formatLeak(leak: Leak): string {
  return `DEMO_LEAK_FOUND: ${leak.path} (${leak.pattern}) at ${String(leak.index)}`;
}
