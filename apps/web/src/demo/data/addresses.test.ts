import { describe, expect, it } from 'vitest';
import { allDemoOutputs } from './all-outputs.ts';

const NOW = Date.UTC(2026, 11, 14, 10, 7, 13);
const TEXT = JSON.stringify(allDemoOutputs(NOW));

const IPV4 = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
// IPv6 is either written with a "::" or with all 8 groups; times like 10:07:13 never match.
const IPV6 = /[0-9a-f:]*::[0-9a-f:]*|(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}/gi;
const DOC_V4 = [/^192\.0\.2\.\d+$/, /^198\.51\.100\.\d+$/, /^203\.0\.113\.\d+$/];
const DOC_V6 = /^2001:db8:/i;

describe('demo data only uses documentation addresses', () => {
  it('every IPv4 is in 192.0.2.0/24, 198.51.100.0/24 or 203.0.113.0/24', () => {
    const found = TEXT.match(IPV4) ?? [];
    expect(found.length, 'the data has at least one address').toBeGreaterThan(0);
    for (const address of found) expect(DOC_V4.some((range) => range.test(address)), address).toBe(true);
  });

  it('every IPv6 is in 2001:db8::/32', () => {
    for (const address of TEXT.match(IPV6) ?? []) expect(DOC_V6.test(address), address).toBe(true);
  });

  it('the IPv6 check does catch a real-looking address', () => {
    expect('"ip":"fd7a:115c:a1e0::1"'.match(IPV6)).not.toBeNull();
    expect('"ip":"2001:db8::7"'.match(IPV6)).not.toBeNull();
    expect('"at":"10:07:13"'.match(IPV6)).toBeNull();
  });
});
