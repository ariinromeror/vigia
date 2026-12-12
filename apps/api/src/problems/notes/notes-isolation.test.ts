import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../../../../..');
const ALLOWED = [
  ['apps', 'api', 'src', 'problems', 'notes'].join(sep) + sep,
  ['packages', 'db', 'src', 'schema'].join(sep) + sep,
  ['packages', 'db', 'src', 'index.ts'].join(sep),
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

function srcDirs(group: 'apps' | 'packages'): string[] {
  return readdirSync(join(ROOT, group), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => join(ROOT, group, d.name, 'src'))
    .filter((dir) => {
      try {
        return readdirSync(dir).length > 0;
      } catch {
        return false;
      }
    });
}

it('only the notes module imports problemNotes', () => {
  const files = [...srcDirs('apps'), ...srcDirs('packages')].flatMap(sourceFiles);
  expect(files.length).toBeGreaterThan(50);
  const offenders = files
    .map((file) => relative(ROOT, file))
    .filter((rel) => !ALLOWED.some((ok) => rel.startsWith(ok)))
    .filter((rel) => readFileSync(join(ROOT, rel), 'utf8').includes('problemNotes'));
  expect(offenders).toStrictEqual([]);
});
