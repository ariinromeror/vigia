import { AppInfo } from '@vigia/shared';
import type { ProposeInput } from '@vigia/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { startFakeGatekeeper } from '../../gatekeeper-client/fake-gatekeeper.ts';
import type { FakeGatekeeper, FakeHandler } from '../../gatekeeper-client/fake-gatekeeper.ts';
import { PIECES } from './index.ts';
import type { PieceDeps } from './index.ts';

let gk: FakeGatekeeper | undefined;
afterEach(async () => {
  await gk?.close();
  gk = undefined;
});

const app = (name: string, over: Partial<AppInfo> = {}): AppInfo =>
  AppInfo.parse({
    name, image: 'x', state: 'running', health: 'none', manageable: true,
    restartCount: 0, startedAt: null, cpuPct: null, memBytes: null, ...over,
  });

async function setup(apps: AppInfo[], handler?: FakeHandler) {
  const calls: string[] = [];
  gk = await startFakeGatekeeper((req, res, body) => {
    calls.push(`${req.url ?? ''}:${body}`);
    if (handler) {
      handler(req, res, body);
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, data: { ok: true } }));
  });
  const current = { apps };
  const deps: PieceDeps = {
    gatekeeper: () => ({ url: gk?.url ?? '', secret: gk?.secret ?? Buffer.alloc(0) }),
    listApps: () => Promise.resolve(current.apps),
  };
  return { deps, calls, current };
}

const restart = (name: string): ProposeInput => ({ kind: 'restart', app: name, reason: 'It hung' });
const codeOf = async (p: Promise<unknown>): Promise<unknown> => ((await p.catch((e: unknown) => e)) as { code: string }).code;

describe('app pieces (restart, stop, start)', () => {
  it('execute also refuses a piece of the panel', async () => {
    const { deps, calls } = await setup([app('vigia-api-1')]);
    expect(await PIECES.restart.execute(deps, { app: 'vigia-api-1', appState: 'running' })).toBe('not-manageable');
    expect(calls).toEqual([]);
  });

  it('prepare keeps the state the app has now', async () => {
    const { deps } = await setup([app('shop', { state: 'exited' })]);
    expect(await PIECES.start.prepare(deps, { kind: 'start', app: 'shop', reason: 'r' })).toEqual({ appState: 'exited', preview: null });
  });

  it('refuses to restart a piece of the panel', async () => {
    const { deps, calls } = await setup([app('vigia-db-1'), app('vigia-api-1'), app('db', { manageable: false })]);
    for (const name of ['vigia-db-1', 'vigia-api-1', 'db']) {
      expect(await codeOf(PIECES.restart.prepare(deps, restart(name)))).toBe('REPAIR_NOT_ALLOWED');
    }
    expect(calls).toEqual([]);
  });

  it('refuses an app that is not manageable', async () => {
    const { deps } = await setup([app('postgres', { manageable: false })]);
    expect(await codeOf(PIECES.stop.prepare(deps, { kind: 'stop', app: 'postgres', reason: 'r' }))).toBe('REPAIR_NOT_ALLOWED');
  });

  it('says REPAIR_APP_NOT_FOUND for an app that does not exist', async () => {
    const { deps } = await setup([app('shop')]);
    expect(await codeOf(PIECES.restart.prepare(deps, restart('ghost')))).toBe('REPAIR_APP_NOT_FOUND');
  });

  it('execute asks the gatekeeper once and says nothing when it works', async () => {
    const { deps, calls } = await setup([app('shop')]);
    expect(await PIECES.restart.execute(deps, { app: 'shop', appState: 'running' })).toBeNull();
    expect(calls).toEqual(['/v1/ops/restartApp:{"name":"shop"}']);
  });

  it('uses the right gatekeeper operation for each kind', async () => {
    const { deps, calls } = await setup([app('shop')]);
    await PIECES.stop.execute(deps, { app: 'shop', appState: 'running' });
    await PIECES.start.execute(deps, { app: 'shop', appState: 'running' });
    expect(calls.map((c) => c.split(':')[0])).toEqual(['/v1/ops/stopApp', '/v1/ops/startApp']);
  });

  it('is stale, without calling the gatekeeper, when the app changed state', async () => {
    const { deps, calls, current } = await setup([app('shop', { state: 'running' })]);
    current.apps = [app('shop', { state: 'exited' })];
    expect(await PIECES.restart.execute(deps, { app: 'shop', appState: 'running' })).toBe('stale');
    expect(calls).toEqual([]);
  });

  it('is stale when the app is gone', async () => {
    const { deps, calls, current } = await setup([app('shop')]);
    current.apps = [];
    expect(await PIECES.restart.execute(deps, { app: 'shop', appState: 'running' })).toBe('stale');
    expect(calls).toEqual([]);
  });

  it('turns a gatekeeper refusal into the reason', async () => {
    const { deps } = await setup([app('shop')], (_req, res) => {
      res.writeHead(403, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: { code: 'GK_NOT_MANAGEABLE', message: 'x' } }));
    });
    expect(await PIECES.restart.execute(deps, { app: 'shop', appState: 'running' })).toBe('not-manageable');
  });

  it('turns a gatekeeper error into the reason gatekeeper', async () => {
    const { deps } = await setup([app('shop')], (_req, res) => {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: { code: 'GK_DOCKER', message: 'x' } }));
    });
    expect(await PIECES.restart.execute(deps, { app: 'shop', appState: 'running' })).toBe('gatekeeper');
  });
});

const answer = (data: unknown): FakeHandler => (_req, res) => {
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ ok: true, data }));
};
const refuse = (status: number, code: string): FakeHandler => (_req, res) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ ok: false, error: { code, message: 'x' } }));
};
const NONE = { app: null, appState: null };

describe('backup piece', () => {
  it('prepare keeps nothing: it is not about an app and has no estimate', async () => {
    const { deps, calls } = await setup([]);
    expect(await PIECES.backup.prepare(deps, { kind: 'backup', reason: 'r' })).toEqual({ appState: null, preview: null });
    expect(calls).toEqual([]);
  });

  it('execute asks the gatekeeper once with an empty body and says nothing when it started', async () => {
    const { deps, calls } = await setup([], answer({ result: 'started' }));
    expect(await PIECES.backup.execute(deps, NONE)).toBeNull();
    expect(calls).toEqual(['/v1/ops/runBackupNow:{}']);
  });

  it('is backup-busy when a backup is already running', async () => {
    const { deps } = await setup([], answer({ result: 'busy' }));
    expect(await PIECES.backup.execute(deps, NONE)).toBe('backup-busy');
  });

  it('is gatekeeper when the gatekeeper fails', async () => {
    const { deps } = await setup([], (_req, res) => { res.writeHead(500); res.end('{}'); });
    expect(await PIECES.backup.execute(deps, NONE)).toBe('gatekeeper');
  });
});

describe('free-space piece', () => {
  const plan = { images: [{ id: 'sha256:a', tags: ['old:1'], sizeBytes: 300 }, { id: 'sha256:b', tags: [], sizeBytes: 200 }], totalBytes: 500 };

  it('prepare keeps the estimate before anything is approved', async () => {
    const { deps, calls } = await setup([], answer(plan));
    expect(await PIECES['free-space'].prepare(deps, { kind: 'free-space', reason: 'r' })).toEqual({ appState: null, preview: { bytes: 500, images: 2 } });
    expect(calls).toEqual(['/v1/ops/planFreeSpace:{}']);
  });

  it('prepare says REPAIR_NOTHING_TO_FREE when there is nothing to remove', async () => {
    const { deps } = await setup([], answer({ images: [], totalBytes: 0 }));
    expect(await codeOf(PIECES['free-space'].prepare(deps, { kind: 'free-space', reason: 'r' }))).toBe('REPAIR_NOTHING_TO_FREE');
  });

  it('prepare says REPAIR_GATEKEEPER_UNAVAILABLE when the host cannot say what is safe', async () => {
    const { deps } = await setup([], refuse(403, 'GK_FREE_SPACE_UNSAFE'));
    expect(await codeOf(PIECES['free-space'].prepare(deps, { kind: 'free-space', reason: 'r' }))).toBe('REPAIR_GATEKEEPER_UNAVAILABLE');
  });

  it('execute asks to free the space and says nothing when it worked', async () => {
    const { deps, calls } = await setup([], answer({ removed: 2, skipped: 0, freedBytes: 500 }));
    expect(await PIECES['free-space'].execute(deps, NONE)).toBeNull();
    expect(calls).toEqual(['/v1/ops/freeSpace:{}']);
  });

  it('execute is free-space-unsafe when the gatekeeper does not know what to protect', async () => {
    const { deps } = await setup([], refuse(403, 'GK_FREE_SPACE_UNSAFE'));
    expect(await PIECES['free-space'].execute(deps, NONE)).toBe('free-space-unsafe');
  });

  it('execute is gatekeeper for any other failure', async () => {
    const { deps } = await setup([], (_req, res) => { res.writeHead(500); res.end('{}'); });
    expect(await PIECES['free-space'].execute(deps, NONE)).toBe('gatekeeper');
  });
});

describe('the closed list', () => {
  it('has one piece for each kind of the closed list', () => {
    expect(Object.keys(PIECES).sort()).toEqual(['backup', 'free-space', 'restart', 'start', 'stop']);
  });
});
