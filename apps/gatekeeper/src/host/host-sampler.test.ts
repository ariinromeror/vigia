import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { FIXTURE_SMART } from '../test/paths.ts';
import { tmpTree } from '../test/tmp-tree.ts';
import { createHostSampler } from './host-sampler.ts';

const STAT = (idle: number, total: number) => `cpu  ${String(total - idle)} 0 0 ${String(idle)} 0 0 0 0 0 0\n`;
const procFiles = (idle: number, total: number) => ({
  stat: STAT(idle, total),
  meminfo: 'MemTotal: 4000000 kB\nMemAvailable: 2000000 kB\nSwapTotal: 0 kB\nSwapFree: 0 kB\n',
  loadavg: '0.10 0.20 0.30 1/100 1\n',
  uptime: '100.00 90.00\n',
});

describe('createHostSampler', () => {
  it('first sample has zero rates, later ones use the previous sample', async () => {
    const proc = tmpTree(procFiles(800, 1000));
    const times = ['2026-12-11T10:00:00Z', '2026-12-11T10:00:05Z'];
    let i = 0;
    const sys = tmpTree({
      'class/net/eth0/device/.keep': '',
      'class/net/eth0/statistics/rx_bytes': '1000\n',
      'class/net/eth0/statistics/tx_bytes': '0\n',
    });
    const paths = { proc, sys, root: tmpdir(), smartFile: FIXTURE_SMART, factsFile: '/nonexistent/host-facts.json' };
    const sampler = createHostSampler(paths, () => new Date(times[Math.min(i++, 1)] ?? ''));

    const first = await sampler.sample();
    expect(first.cpuPct).toBe(0);
    expect(first.netRxBps).toBe(0);

    // 100 more ticks, 50 idle: cpu is 50 % busy.
    writeFileSync(`${proc}/stat`, STAT(850, 1100));
    writeFileSync(`${sys}/class/net/eth0/statistics/rx_bytes`, '6000\n');
    const second = await sampler.sample();
    expect(second.cpuPct).toBe(50);
    expect(second.netRxBps).toBe(1000);
    expect(second.at).toBe('2026-12-11T10:00:05.000Z');
  });
});
