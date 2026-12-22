import { describe, expect, it } from 'vitest';
import { isPrivateClient, privateNetworks } from './private-network.ts';

describe('private network of the repairer door', () => {
  const nets = privateNetworks([]);

  it('lets the private network in, v4 and v6', () => {
    expect(isPrivateClient('100.64.0.7', nets)).toBe(true);
    expect(isPrivateClient('100.127.255.254', nets)).toBe(true);
    expect(isPrivateClient('fd7a:115c:a1e0::1', nets)).toBe(true);
  });

  it('lets an IPv4 wrapped in IPv6 in when it is private', () => {
    expect(isPrivateClient('::ffff:100.64.0.1', nets)).toBe(true);
    expect(isPrivateClient('::ffff:192.0.2.5', nets)).toBe(false);
  });

  it('keeps containers, the internet and loopback out', () => {
    expect(isPrivateClient('172.30.0.40', nets)).toBe(false);
    expect(isPrivateClient('192.0.2.5', nets)).toBe(false);
    expect(isPrivateClient('100.128.0.1', nets)).toBe(false);
    expect(isPrivateClient('127.0.0.1', nets)).toBe(false);
  });

  it('adds extra networks and ignores garbage', () => {
    const extra = privateNetworks(['10.9.0.0/16', 'not-a-network', '']);
    expect(isPrivateClient('10.9.3.4', extra)).toBe(true);
    expect(isPrivateClient('10.8.3.4', extra)).toBe(false);
  });

  it('ignores an entry whose prefix is missing or not a number, so a typo never opens the door to everyone', () => {
    const typo = privateNetworks(['10.9.0.0/', '10.9.0.0/x', '10.9.0.0/ 8', '10.9.0.0/1.5']);
    expect(isPrivateClient('8.8.8.8', typo)).toBe(false);
    expect(isPrivateClient('10.9.3.4', typo)).toBe(false);
  });

  it('says false for an address it cannot read', () => {
    expect(isPrivateClient('garbage', nets)).toBe(false);
  });
});
