import { BlockList, isIP } from 'node:net';

const BUILT_IN: readonly [string, number, 'ipv4' | 'ipv6'][] = [
  ['100.64.0.0', 10, 'ipv4'],
  ['fd7a:115c:a1e0::', 48, 'ipv6'],
];

/** The private network (Tailscale) plus any extra `address/bits` entries; entries that do not parse are skipped. */
export function privateNetworks(extra: readonly string[]): BlockList {
  const list = new BlockList();
  for (const [net, bits, type] of BUILT_IN) list.addSubnet(net, bits, type);
  for (const entry of extra) {
    const [address, bitsText] = entry.trim().split('/');
    // `Number('')` is 0: a prefix that is missing or not plain digits must never become /0 (everyone).
    if (bitsText === undefined || !/^\d{1,3}$/.test(bitsText)) continue;
    const bits = Number(bitsText);
    const family = address ? isIP(address) : 0;
    if (!address || family === 0) continue;
    const type = family === 4 ? 'ipv4' : 'ipv6';
    if (bits < 0 || bits > (family === 4 ? 32 : 128)) continue;
    list.addSubnet(address, bits, type);
  }
  return list;
}

/** True when the client address is inside the list. An IPv4 wrapped in IPv6 counts as that IPv4. */
export function isPrivateClient(ip: string, list: BlockList): boolean {
  const plain = ip.toLowerCase().startsWith('::ffff:') ? ip.slice(7) : ip;
  const family = isIP(plain);
  if (family === 0) return false;
  return list.check(plain, family === 4 ? 'ipv4' : 'ipv6');
}
