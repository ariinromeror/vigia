import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { parseExtraPatterns } from './extra-patterns.ts';
import { findLeaks, formatLeak } from './leak-check.ts';
import { LEAK_PATTERNS } from './leak-patterns.ts';

const TEXT_EXTENSIONS = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt', '.map', '.webmanifest']);

function usage(reason: string): never {
  console.error(`DEMO_CHECK_USAGE: ${reason}. Use: node demo-build/check-demo-build.ts <dir> [--extra <file>]`);
  process.exit(2);
}

function listTextFiles(root: string, dir = root): { path: string; text: string }[] {
  const files: { path: string; text: string }[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) files.push(...listTextFiles(root, full));
    else if (name === '_headers' || TEXT_EXTENSIONS.has(extname(name))) {
      files.push({ path: relative(root, full), text: readFileSync(full, 'utf8') });
    }
  }
  return files;
}

const [dir, flag, extraFile] = process.argv.slice(2);
if (!dir) usage('missing build folder');
if (!existsSync(dir) || !statSync(dir).isDirectory()) usage('build folder not found');
if (flag !== undefined && flag !== '--extra') usage('unknown option');
if (flag === '--extra' && (!extraFile || !existsSync(extraFile))) usage('--extra needs an existing file');

const patterns = [...LEAK_PATTERNS, ...(extraFile ? parseExtraPatterns(readFileSync(extraFile, 'utf8')) : [])];
const files = listTextFiles(dir);
const leaks = findLeaks(files, patterns);
for (const leak of leaks) console.error(formatLeak(leak));
if (leaks.length > 0) process.exit(1);
console.log(`DEMO_CHECK_OK: ${String(files.length)} files checked, no leaks`);
