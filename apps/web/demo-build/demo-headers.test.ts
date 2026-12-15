// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { DEMO_HEADERS_FILE } from './demo-headers.ts';

function cspOf(file: string): string {
  const line = file.split('\n').find((l) => l.trim().startsWith('Content-Security-Policy:'));
  if (!line) throw new Error('CSP_LINE_MISSING');
  return line.trim().slice('Content-Security-Policy:'.length).trim();
}

describe('DEMO_HEADERS_FILE', () => {
  it('uses the Cloudflare Pages _headers format', () => {
    const lines = DEMO_HEADERS_FILE.split('\n').filter((l) => l !== '');
    expect(lines[0]).toBe('/*');
    for (const line of lines.slice(1)) expect(line.startsWith('  ')).toBe(true);
  });
  it("csp has connect-src 'self' and no ws, wss or wildcard", () => {
    const csp = cspOf(DEMO_HEADERS_FILE);
    expect(csp).toContain("connect-src 'self'");
    for (const bad of ['ws:', 'wss:', '*', 'http:', 'https:']) expect(csp).not.toContain(bad);
  });
  it('csp locks down workers, manifest, forms, framing and defaults', () => {
    const csp = cspOf(DEMO_HEADERS_FILE);
    for (const part of ["worker-src 'none'", "manifest-src 'none'", "form-action 'none'", "default-src 'self'", "frame-ancestors 'none'"]) {
      expect(csp).toContain(part);
    }
  });
  it('keeps the other five security headers of the API', () => {
    const api = readFileSync(new URL('../../api/src/security/headers.ts', import.meta.url), 'utf8');
    for (const name of ['X-Frame-Options', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy', 'Cross-Origin-Opener-Policy']) {
      const match = new RegExp(`'${name}':\\s*'([^']+)'`).exec(api);
      expect(match, `API header missing: ${name}`).not.toBeNull();
      expect(DEMO_HEADERS_FILE).toContain(`  ${name}: ${match?.[1] ?? ''}`);
    }
  });
});
