// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { LEAK_PATTERNS } from './leak-patterns.ts';

function matches(name: string, text: string): boolean {
  const pattern = LEAK_PATTERNS.find((p) => p.name === name);
  if (!pattern) throw new Error(`LEAK_PATTERN_MISSING: ${name}`);
  return new RegExp(pattern.regex.source, pattern.regex.flags.replace('g', '')).test(text);
}

const CASES: { name: string; hits: string[]; misses: string[] }[] = [
  { name: 'tailscale-ipv4', hits: ['100.64.0.7', 'ip=100.127.1.1;', '100.64.0.0'], misses: ['100.128.0.1', '100.63.1.1', '1100.64.0.7', '100.64.0.71.2'] },
  { name: 'tailscale-ipv6', hits: ['fd7a:115c:a1e0:ab12::1', 'FD7A:115C:A1E0:1::2'], misses: ['fd7a:115c:a1e1:ab12::1', 'fd00:115c:a1e0::1'] },
  { name: 'tailnet-name', hits: ['tail1234.ts.net', 'host.tail1234.ts.net/path'], misses: ['charts.network is not a tailnet name', 'fruits.nets'] },
  { name: 'mimbri-domain', hits: ['https://panel.mimbri.com/x', 'mimbri.com', 'x.vigia.mimbri.com', 'my-vigia.mimbri.com', 'a@vigia.mimbri.com'], misses: ['https://vigia.mimbri.com/share.png', 'vigia.mimbri.com', 'mimbri-fan.org', 'example.com'] },
  { name: 'private-ipv4-10', hits: ['10.0.0.5', 'host=10.255.3.4:80'], misses: ['110.0.0.5', '10.0.0', '210.1.2.3'] },
  { name: 'private-ipv4-172', hits: ['172.16.0.1', '172.31.255.254'], misses: ['172.32.0.1', '172.15.0.1', '1172.16.0.1'] },
  { name: 'private-ipv4-192', hits: ['192.168.1.10', 'x 192.168.0.1:3000'], misses: ['192.0.2.5', '198.51.100.7', '203.0.113.9', '1192.168.1.10'] },
  { name: 'owner-name', hits: ['arin', 'Arin', 'by ARIN.', 'user-arin'], misses: ['marina', 'Arinc', 'arina'] },
  { name: 'personal-email', hits: ['someone@gmail.com', 'a.b@Hotmail.com', 'x@outlook.com', 'x@yahoo.com', 'x@icloud.com', 'x@proton.me', 'x@protonmail.com'], misses: ['user@example.com', 'x@gmail.example.org'] },
];

describe('LEAK_PATTERNS', () => {
  it('has exactly the expected pattern names', () => {
    expect(LEAK_PATTERNS.map((p) => p.name).sort()).toEqual(CASES.map((c) => c.name).sort());
  });
  for (const { name, hits, misses } of CASES) {
    it(`${name} catches what it should and not look-alikes`, () => {
      for (const text of hits) expect(matches(name, text), `should catch: ${text}`).toBe(true);
      for (const text of misses) expect(matches(name, text), `should not catch: ${text}`).toBe(false);
    });
  }
});
