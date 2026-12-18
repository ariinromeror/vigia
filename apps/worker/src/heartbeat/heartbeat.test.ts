import { afterEach, describe, expect, it, vi } from 'vitest';
import { appSettings, closeDb, createDb, hostMetricMinutes, runMigrations, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { heartbeatOnce } from './heartbeat.ts';

const NOW = new Date('2026-12-12T10:00:00Z');
const URL_ = 'https://hc.example/secret-token';
let current: Db | undefined;
afterEach(async () => {
  if (current) await closeDb(current);
  current = undefined;
});

const reply = (status: number) => (() => Promise.resolve(new Response('', { status }))) as typeof fetch;
const fail = (error: Error) => (() => Promise.reject(error)) as typeof fetch;

async function setup(minuteAgeMin: number | null) {
  current = await createDb({ nodeEnv: 'test' });
  await runMigrations(current);
  const [server] = await current.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  if (minuteAgeMin !== null) {
    await current.insert(hostMetricMinutes).values({
      serverId: server.id,
      minute: new Date(NOW.getTime() - minuteAgeMin * 60_000),
      cpuAvg: 1, cpuMax: 1, memUsedAvg: 1, swapUsedAvg: 0, diskUsed: 1,
      load1Avg: 1, netRxBpsAvg: 0, netTxBpsAvg: 0,
    });
  }
  const run = (url: string | null, fetchFn: typeof fetch) =>
    heartbeatOnce({ db: current as Db, serverId: server.id, url, fetch: fetchFn, now: () => NOW });
  const saved = async () => (await (current as Db).select().from(appSettings))[0]?.value;
  return { run, saved };
}

describe('heartbeat', () => {
  it('fresh data pings', async () => {
    const { run, saved } = await setup(1);
    const fetchFn = vi.fn(reply(200));
    expect(await run(URL_, fetchFn)).toBe('ok');
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(await saved()).toEqual({ lastOkAt: NOW.toISOString(), lastError: null });
  });

  it('stale data does not ping', async () => {
    const { run, saved } = await setup(5);
    const fetchFn = vi.fn();
    expect(await run(URL_, fetchFn as unknown as typeof fetch)).toBe('stale');
    expect(fetchFn).not.toHaveBeenCalled();
    expect(await saved()).toBeUndefined();
  });

  it('no data at all is stale', async () => {
    const { run } = await setup(null);
    expect(await run(URL_, vi.fn() as unknown as typeof fetch)).toBe('stale');
  });

  it('no url is off', async () => {
    const { run, saved } = await setup(1);
    const fetchFn = vi.fn();
    expect(await run(null, fetchFn as unknown as typeof fetch)).toBe('off');
    expect(fetchFn).not.toHaveBeenCalled();
    expect(await saved()).toBeUndefined();
  });

  it('failed ping is saved as lastError', async () => {
    const { run, saved } = await setup(1);
    expect(await run(URL_, reply(503))).toBe('failed');
    expect(await saved()).toEqual({ lastOkAt: null, lastError: 'status 503' });
    expect(await run(URL_, fail(new TypeError(`fetch failed ${URL_}`)))).toBe('failed');
    const value = await saved();
    expect(value).toEqual({ lastOkAt: null, lastError: 'TypeError' });
    expect(JSON.stringify(value)).not.toContain('secret-token');
  });

  it('a network failure names its cause', async () => {
    const { run, saved } = await setup(1);
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const cause = { code: 'ENOTFOUND', hostname: 'hc.example' };
    expect(await run(URL_, fail(new TypeError(`fetch failed ${URL_}`, { cause })))).toBe('failed');
    expect(log).toHaveBeenCalledWith('worker: HEARTBEAT_FAILED (TypeError: ENOTFOUND)');
    expect(await saved()).toEqual({ lastOkAt: null, lastError: 'TypeError: ENOTFOUND' });
    log.mockRestore();
  });

  it('a failure keeps the previous lastOkAt', async () => {
    const { run, saved } = await setup(1);
    await run(URL_, reply(200));
    await run(URL_, reply(500));
    expect(await saved()).toEqual({ lastOkAt: NOW.toISOString(), lastError: 'status 500' });
  });
});
