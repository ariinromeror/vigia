import { describe, expect, it } from 'vitest';
import { allDemoOutputs } from './all-outputs.ts';

const NOW = Date.UTC(2026, 11, 14, 10, 7, 13);
const TEXT = JSON.stringify(allDemoOutputs(NOW));

const PRIVATE_V4 = /\b(?:10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.\d{1,3}\.\d{1,3}\b/;

describe('demo data holds nothing from a real machine', () => {
  it.each([
    ['the owner name', /\barin\b/i],
    ['a tailnet name', /ts\.net/i],
    ['the personal domain', /mimbri/i],
    ['a Tailscale IPv6', /fd7a:115c:a1e0/i],
    ['a private or Tailscale IPv4', PRIVATE_V4],
  ])('no string has %s', (_name, pattern) => {
    expect(pattern.test(TEXT)).toBe(false);
  });

  it('the private IPv4 pattern does catch private ranges', () => {
    for (const bad of ['192.168.1.20', '10.0.0.5', '172.16.4.1', '100.64.0.7'])
      expect(PRIVATE_V4.test(bad), bad).toBe(true);
    expect(PRIVATE_V4.test('198.51.100.20')).toBe(false);
  });
});
