import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createServer, type SampleOptions } from './server.ts';

const open: ReturnType<typeof createServer>[] = [];

async function start(opts: Partial<SampleOptions> & { chaos: boolean }) {
  const err = vi.fn<(s: string) => void>();
  const exit = vi.fn<(code: number) => void>();
  const server = createServer({ log: () => undefined, err, exit, slowMs: 5, ...opts });
  open.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  return { base, err, exit };
}

afterEach(async () => {
  for (const s of open.splice(0)) await new Promise((r) => s.close(r));
});

describe('sample app', () => {
  it('health returns ok', async () => {
    const { base } = await start({ chaos: false });
    const res = await fetch(`${base}/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('orders returns 3 orders', async () => {
    const { base } = await start({ chaos: false });
    const body = (await (await fetch(`${base}/orders`)).json()) as unknown[];
    expect(body).toHaveLength(3);
  });

  it('unknown path is 404', async () => {
    const { base } = await start({ chaos: true });
    expect((await fetch(`${base}/nope`)).status).toBe(404);
  });

  it('chaos routes are 404 when SAMPLE_CHAOS is off', async () => {
    const { base, err } = await start({ chaos: false });
    for (const p of ['error', 'db', 'slow', 'memory', 'crash']) {
      expect((await fetch(`${base}/chaos/${p}`)).status).toBe(404);
    }
    expect(err).not.toHaveBeenCalled();
  });

  it('chaos error writes a stack trace to stderr', async () => {
    const { base, err } = await start({ chaos: true });
    expect((await fetch(`${base}/chaos/error`)).status).toBe(500);
    expect(String(err.mock.calls[0]?.[0])).toMatch(/Error: .*\n\s+at /);
  });

  it('chaos db writes an ECONNREFUSED line to stderr', async () => {
    const { base, err } = await start({ chaos: true });
    expect((await fetch(`${base}/chaos/db`)).status).toBe(500);
    expect(String(err.mock.calls[0]?.[0])).toContain('Error: connect ECONNREFUSED 10.0.0.5:5432 (database "orders")');
  });

  it('chaos slow replies after the delay', async () => {
    const { base } = await start({ chaos: true, slowMs: 30 });
    const t0 = Date.now();
    expect((await fetch(`${base}/chaos/slow`)).status).toBe(200);
    expect(Date.now() - t0).toBeGreaterThanOrEqual(25);
  });

  it('memory scenario stops at the configured cap', async () => {
    const { base } = await start({ chaos: true, memoryCapBytes: 3 * 1024 * 1024 });
    const body = (await (await fetch(`${base}/chaos/memory`)).json()) as { heldBytes: number };
    expect(body.heldBytes).toBeGreaterThanOrEqual(3 * 1024 * 1024);
    expect(body.heldBytes).toBeLessThan(5 * 1024 * 1024);
  });

  it('crash route calls exit with code 1', async () => {
    const { base, exit } = await start({ chaos: true });
    expect((await fetch(`${base}/chaos/crash`)).status).toBe(200);
    await vi.waitFor(() => { expect(exit).toHaveBeenCalledWith(1); });
  });

  it('logs requests to stdout by default', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const server = createServer({ chaos: false });
    open.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    await fetch(`http://127.0.0.1:${String((server.address() as AddressInfo).port)}/health`);
    expect(write).toHaveBeenCalledWith('GET /health\n');
    write.mockRestore();
  });
});
