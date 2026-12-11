import { symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GatekeeperError } from '../errors.ts';
import { FIXTURE_SYS } from '../test/paths.ts';
import { tmpTree } from '../test/tmp-tree.ts';
import { netRates, readNetSample } from './network.ts';

describe('readNetSample', () => {
  it('network ignores virtual interfaces', async () => {
    expect(await readNetSample(FIXTURE_SYS, 5000)).toEqual({ rxBytes: 1200, txBytes: 600, atMs: 5000 });
  });

  it('counts interfaces that are symlinks to directories', async () => {
    const dir = tmpTree({
      'devices/pci/eth0/statistics/rx_bytes': '40\n',
      'devices/pci/eth0/statistics/tx_bytes': '2\n',
      'devices/pci/eth0/device/.keep': '',
      'class/net/.keep': '',
    });
    symlinkSync(`${dir}/devices/pci/eth0`, `${dir}/class/net/eth0`);
    expect(await readNetSample(dir, 1)).toEqual({ rxBytes: 40, txBytes: 2, atMs: 1 });
  });

  it('skips an interface with unreadable counters', async () => {
    const dir = tmpTree({
      'class/net/eth0/device/.keep': '',
      'class/net/eth1/device/.keep': '',
      'class/net/eth1/statistics/rx_bytes': '5',
      'class/net/eth1/statistics/tx_bytes': '6',
    });
    expect(await readNetSample(dir, 1)).toEqual({ rxBytes: 5, txBytes: 6, atMs: 1 });
  });

  it('throws GK_HOST_READ when the net directory is missing', async () => {
    const err = await readNetSample(tmpTree({}), 1).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GatekeeperError);
    expect((err as GatekeeperError).message).toMatch(/^network: /);
  });
});

describe('netRates', () => {
  const prev = { rxBytes: 1000, txBytes: 500, atMs: 0 };

  it('computes bytes per second from two samples', () => {
    expect(netRates(prev, { rxBytes: 3000, txBytes: 1500, atMs: 2000 })).toEqual({ netRxBps: 1000, netTxBps: 500 });
  });

  it('returns 0 without a previous sample', () => {
    expect(netRates(null, prev)).toEqual({ netRxBps: 0, netTxBps: 0 });
  });

  it('returns 0 on counter reset', () => {
    expect(netRates(prev, { rxBytes: 10, txBytes: 5, atMs: 1000 })).toEqual({ netRxBps: 0, netTxBps: 0 });
  });

  it('returns 0 on zero or negative elapsed time', () => {
    expect(netRates(prev, { ...prev, rxBytes: 2000 })).toEqual({ netRxBps: 0, netTxBps: 0 });
    expect(netRates({ ...prev, atMs: 10 }, { rxBytes: 2000, txBytes: 600, atMs: 5 })).toEqual({
      netRxBps: 0,
      netTxBps: 0,
    });
  });
});

