const MAPPED_PREFIX = '::ffff:';

function normalise(address: string): string {
  return address.toLowerCase().startsWith(MAPPED_PREFIX) ? address.slice(MAPPED_PREFIX.length) : address;
}

/** True only when the peer address is the API's IP (IPv4-mapped IPv6 counts as its IPv4). */
export function isAllowedSource(remoteAddress: string | undefined, apiIp: string): boolean {
  if (remoteAddress === undefined) return false;
  return normalise(remoteAddress) === normalise(apiIp);
}
