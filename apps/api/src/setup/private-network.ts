import { isIPv4, isIPv6 } from 'node:net';

function inTailnetV4(ip: string): boolean {
  if (!isIPv4(ip)) return false;
  const [a, b] = ip.split('.').map(Number);
  // 100.64.0.0/10 is 100.64.x.x to 100.127.x.x
  return a === 100 && b !== undefined && b >= 64 && b <= 127;
}

function inTailnetV6(ip: string): boolean {
  if (!isIPv6(ip)) return false;
  // fd7a:115c:a1e0::/48 is the first three 16-bit groups; expand "::" before comparing.
  const [head = '', tail] = ip.toLowerCase().split('::');
  const first = head.split(':').filter(Boolean);
  if (tail === undefined && first.length < 3) return false;
  const groups = first.slice(0, 3).map((g) => g.padStart(4, '0'));
  return groups.length === 3 && groups.join(':') === 'fd7a:115c:a1e0';
}

/** True only for Tailscale addresses: 100.64.0.0/10 and fd7a:115c:a1e0::/48. */
export function isPrivateTailnetIp(ip: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped?.[1] !== undefined) return inTailnetV4(mapped[1]);
  return inTailnetV4(ip) || inTailnetV6(ip);
}
