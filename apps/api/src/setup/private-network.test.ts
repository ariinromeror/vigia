import { describe, expect, it } from 'vitest';
import { isPrivateTailnetIp } from './private-network.ts';

describe('isPrivateTailnetIp', () => {
  it.each(['100.64.0.1', '100.100.100.100', '100.127.255.254', '::ffff:100.64.0.5', 'fd7a:115c:a1e0::1', 'FD7A:115C:A1E0:ab12::9'])(
    'accepts %s',
    (ip) => {
      expect(isPrivateTailnetIp(ip)).toBe(true);
    },
  );

  it.each(['100.63.255.255', '100.128.0.0', '10.0.0.1', '192.168.1.5', '8.8.8.8', '::1', 'fd7a:115c:a1e1::1', 'fd7b:115c:a1e0::1', '::ffff:8.8.8.8', '', 'nope', '100.64.0', '100.64.0.1.2', '100.64.0.256'])(
    'rejects %s',
    (ip) => {
      expect(isPrivateTailnetIp(ip)).toBe(false);
    },
  );
});
