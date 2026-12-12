import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { HostStatus } from '@vigia/shared';
import { GatekeeperError } from '../errors.ts';
import { FIXTURE_PROC, FIXTURE_SMART, FIXTURE_SYS } from '../test/paths.ts';
import { tmpTree } from '../test/tmp-tree.ts';
import { type HostPaths, readHostStatus } from './host-status.ts';

const paths: HostPaths = { proc: FIXTURE_PROC, sys: FIXTURE_SYS, root: tmpdir(), smartFile: FIXTURE_SMART, factsFile: '/nonexistent/host-facts.json' };
const now = new Date('2026-12-11T10:01:00.000Z');

describe('readHostStatus', () => {
  it('returns a valid HostStatus with zero rates on the first call', async () => {
    const { status, cpu, net } = await readHostStatus(paths, null, now);
    expect(HostStatus.safeParse(status).success).toBe(true);
    expect(status).toMatchObject({
      at: '2026-12-11T10:01:00.000Z',
      cpuPct: 0,
      netRxBps: 0,
      netTxBps: 0,
      memUsedBytes: 2_000_000 * 1024,
      load1: 0.52,
      uptimeS: 12345.67,
      tempC: 52,
      battery: { levelPct: 55, pluggedIn: false, healthPct: 80 },
    });
    expect(status.smart?.ok).toBe(true);
    expect(cpu).toEqual({ idle: 850, total: 1000 });
    expect(net).toEqual({ rxBytes: 1200, txBytes: 600, atMs: now.getTime() });
  });

  it('uses previous samples for cpu and network rates', async () => {
    const prev = { idle: 850 - 100, total: 1000 - 100 };
    const prevNet = { rxBytes: 200, txBytes: 100, atMs: now.getTime() - 2000 };
    const { status } = await readHostStatus(paths, prev, now, prevNet);
    expect(status.cpuPct).toBe(0);
    expect(status.netRxBps).toBe(500);
    expect(status.netTxBps).toBe(250);
    const { status: busy } = await readHostStatus(paths, { idle: 750, total: 800 }, now);
    expect(busy.cpuPct).toBe(50);
  });

  it('optional readings degrade to null instead of throwing', async () => {
    const bare = { ...paths, sys: tmpTree({ 'class/net/.keep': '' }), smartFile: '/nonexistent/smart.json', factsFile: '/nonexistent/host-facts.json' };
    const { status } = await readHostStatus(bare, null, now);
    expect(status.tempC).toBeNull();
    expect(status.battery).toBeNull();
    expect(status.smart).toBeNull();
  });

  it('fills facts from the host facts file', async () => {
    const facts = { at: '2026-12-11T10:00:00.000Z', rebootRequired: false, updates: 1, securityUpdates: 0, tailscalePeers: [] };
    const dir = tmpTree({ 'host-facts.json': JSON.stringify(facts) });
    const { status } = await readHostStatus({ ...paths, factsFile: `${dir}/host-facts.json` }, null, now);
    expect(status.facts).toEqual(facts);
  });

  it('a required reading failing throws GK_HOST_READ', async () => {
    const broken = { ...paths, proc: tmpTree({}) };
    const err = await readHostStatus(broken, null, now).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GatekeeperError);
    expect((err as GatekeeperError).code).toBe('GK_HOST_READ');
  });
});
