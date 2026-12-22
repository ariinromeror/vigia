import { afterEach, describe, expect, it, vi } from 'vitest';
import { startFakeGatekeeper } from '../../gatekeeper-client/fake-gatekeeper.ts';
import type { FakeGatekeeper } from '../../gatekeeper-client/fake-gatekeeper.ts';
import { PIECES } from './index.ts';
import type { PieceDeps } from './index.ts';

let gk: FakeGatekeeper | undefined;
afterEach(async () => {
  vi.restoreAllMocks();
  await gk?.close();
  gk = undefined;
});

/** The first clean-up of a neglected server removes over a hundred images; 30 seconds is too short for that. */
describe('free-space waits long enough for a big first clean-up', () => {
  it('execute gives the gatekeeper at least two minutes', async () => {
    gk = await startFakeGatekeeper((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, data: { removed: 127, skipped: 0, freedBytes: 1 } }));
    });
    const waits: number[] = [];
    const real = AbortSignal.timeout.bind(AbortSignal);
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms: number) => {
      waits.push(ms);
      return real(ms);
    });
    const deps: PieceDeps = {
      gatekeeper: () => ({ url: gk?.url ?? '', secret: gk?.secret ?? Buffer.alloc(0) }),
      listApps: () => Promise.resolve([]),
    };
    expect(await PIECES['free-space'].execute(deps, { app: null, appState: null })).toBeNull();
    expect(Math.max(...waits)).toBeGreaterThanOrEqual(120_000);
  });
});
