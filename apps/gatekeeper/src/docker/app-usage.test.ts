import { describe, expect, it } from 'vitest';
import { dockerFixture } from '../test/docker-fake.ts';
import { NO_USAGE, type StatsResult, createUsageTracker } from './app-usage.ts';

const MAX_AGE = 180_000;
const START = '2026-12-11T08:00:00Z';
const fixture = dockerFixture('stats-vigia-api.json') as StatsResult;
const MEM = 104857600 - 4857600;

const reading = (total: number, system: number): StatsResult => ({
  ...fixture,
  cpu_stats: { cpu_usage: { total_usage: total }, system_cpu_usage: system },
});

/** A tracker with two readings of "web", one minute apart. */
function twoReadings(first: StatsResult, second: StatsResult, secondStart = START) {
  const tracker = createUsageTracker(MAX_AGE);
  tracker.record('web', START, first, 0);
  tracker.record('web', secondStart, second, 60_000);
  return tracker.get('web', secondStart, 60_000);
}

describe('createUsageTracker', () => {
  it('the first reading gives memory but no cpu', () => {
    const tracker = createUsageTracker(MAX_AGE);
    tracker.record('web', START, fixture, 0);
    expect(tracker.get('web', START, 0)).toEqual({ cpuPct: null, memBytes: MEM });
  });

  it('the second reading gives the share of the whole server', () => {
    const usage = twoReadings(reading(1e9, 100e9), reading(4e9, 220e9));
    expect(usage.cpuPct).toBeCloseTo(2.5, 6);
    expect(usage.memBytes).toBe(MEM);
  });

  it('a restart gives no cpu figure', () => {
    const usage = twoReadings(reading(4e9, 100e9), reading(5e9, 220e9), '2026-12-11T09:00:00Z');
    expect(usage).toEqual({ cpuPct: null, memBytes: MEM });
  });

  it('counters going down give no cpu figure', () => {
    expect(twoReadings(reading(4e9, 100e9), reading(1e9, 220e9)).cpuPct).toBeNull();
    expect(twoReadings(reading(1e9, 220e9), reading(4e9, 100e9)).cpuPct).toBeNull();
  });

  it('missing counters give no cpu figure', () => {
    const bare: StatsResult = { memory_stats: { usage: 10 } };
    expect(twoReadings(bare, reading(4e9, 220e9)).cpuPct).toBeNull();
    expect(twoReadings(reading(1e9, 100e9), bare).cpuPct).toBeNull();
  });

  it('the share never goes above 100', () => {
    expect(twoReadings(reading(0, 100e9), reading(900e9, 200e9)).cpuPct).toBe(100);
  });

  it('a reading older than the limit is no data', () => {
    const tracker = createUsageTracker(MAX_AGE);
    tracker.record('web', START, fixture, 0);
    expect(tracker.get('web', START, 180_000).memBytes).toBe(MEM);
    expect(tracker.get('web', START, 180_001)).toEqual(NO_USAGE);
  });

  it('a reading from before a restart is no data', () => {
    const tracker = createUsageTracker(MAX_AGE);
    tracker.record('web', START, fixture, 0);
    expect(tracker.get('web', '2026-12-11T09:00:00Z', 0)).toEqual(NO_USAGE);
    expect(tracker.get('ghost', START, 0)).toEqual(NO_USAGE);
  });

  it('a reading without memory usage is ignored', () => {
    const tracker = createUsageTracker(MAX_AGE);
    tracker.record('web', START, { cpu_stats: fixture.cpu_stats ?? {}, memory_stats: {} }, 0);
    expect(tracker.get('web', START, 0)).toEqual(NO_USAGE);
  });

  it('memory falls back to cache and never goes below 0', () => {
    const tracker = createUsageTracker(MAX_AGE);
    tracker.record('web', START, { memory_stats: { usage: 10, stats: { cache: 4 } } }, 0);
    expect(tracker.get('web', START, 0).memBytes).toBe(6);
    tracker.record('web', START, { memory_stats: { usage: 10, stats: { cache: 99 } } }, 0);
    expect(tracker.get('web', START, 0).memBytes).toBe(0);
  });

  it('keep forgets the containers that are gone', () => {
    const tracker = createUsageTracker(MAX_AGE);
    tracker.record('web', START, fixture, 0);
    tracker.record('old', START, fixture, 0);
    tracker.keep(new Set(['web']));
    expect(tracker.get('old', START, 0)).toEqual(NO_USAGE);
    expect(tracker.get('web', START, 0).memBytes).toBe(MEM);
  });
});
