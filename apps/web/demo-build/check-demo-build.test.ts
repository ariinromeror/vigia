// @vitest-environment node
import { describe, it, expect, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Absolute: the suite runs from apps/web and from the repository root (CI).
const SCRIPT = fileURLToPath(new URL('./check-demo-build.ts', import.meta.url));

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'demo-check-'));
  made.push(dir);
  return dir;
}

function run(...args: string[]) {
  const r = spawnSync('node', [SCRIPT, ...args], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

describe('check-demo-build script', () => {
  it('clean folder exits 0', () => {
    const dir = tempDir();
    writeFileSync(join(dir, 'index.html'), '<html>hello</html>');
    expect(run(dir).code).toBe(0);
  });
  it('a leak exits 1 with path, pattern and position but never the text', () => {
    const dir = tempDir();
    mkdirSync(join(dir, 'assets'));
    writeFileSync(join(dir, 'assets', 'app.js'), 'x = "100.76.24.46"');
    const r = run(dir);
    expect(r.code).toBe(1);
    expect(r.err).toContain('DEMO_LEAK_FOUND:');
    expect(r.err).toContain('app.js');
    expect(r.err).toContain('(tailscale-ipv4)');
    expect(r.err).toContain('at 5');
    expect(r.err + r.out).not.toContain('100.76.24.46');
  });
  it('also reads _headers and .webmanifest', () => {
    const dir = tempDir();
    writeFileSync(join(dir, '_headers'), 'x 192.168.1.10');
    writeFileSync(join(dir, 'a.webmanifest'), '{"n":"vigia.mimbri.com"}');
    const r = run(dir);
    expect(r.code).toBe(1);
    expect(r.err).toContain('(private-ipv4-192)');
    expect(r.err).toContain('(mimbri-domain)');
  });
  it('ignores png files', () => {
    const dir = tempDir();
    writeFileSync(join(dir, 'icon.png'), '100.76.24.46');
    expect(run(dir).code).toBe(0);
  });
  it('no arguments exits 2 with DEMO_CHECK_USAGE', () => {
    const r = run();
    expect(r.code).toBe(2);
    expect(r.err).toContain('DEMO_CHECK_USAGE');
  });
  it('missing folder exits 2 with DEMO_CHECK_USAGE', () => {
    const r = run(join(tmpdir(), 'demo-check-does-not-exist'));
    expect(r.code).toBe(2);
    expect(r.err).toContain('DEMO_CHECK_USAGE');
  });
  it('--extra without a file exits 2', () => {
    const dir = tempDir();
    const r = run(dir, '--extra');
    expect(r.code).toBe(2);
    expect(r.err).toContain('DEMO_CHECK_USAGE');
  });
  it('--extra file catches the extra name and never prints it', () => {
    const dir = tempDir();
    const extra = join(tempDir(), 'extra.txt');
    writeFileSync(extra, '# names\nmy-fake-laptop\n');
    writeFileSync(join(dir, 'a.js'), 'host = "my-fake-laptop"');
    const r = run(dir, '--extra', extra);
    expect(r.code).toBe(1);
    expect(r.err).toContain('(extra-1)');
    expect(r.err + r.out).not.toContain('my-fake-laptop');
  });
});
