import { afterEach, describe, expect, it, vi } from 'vitest';
import { getNetwork, setNetwork, type Network } from './network.ts';

const original = getNetwork();
afterEach(() => {
  setNetwork(original);
  vi.unstubAllGlobals();
});

describe('network', () => {
  it('getNetwork uses the browser globals by default', async () => {
    const fakeFetch = vi.fn(() => Promise.resolve(new Response('{}')));
    const FakeWebSocket = function FakeWebSocket() {
      return undefined;
    } as unknown as typeof WebSocket;
    const serviceWorker = { ready: Promise.resolve({}) };
    vi.stubGlobal('fetch', fakeFetch);
    vi.stubGlobal('WebSocket', FakeWebSocket);
    vi.stubGlobal('navigator', { serviceWorker });

    const network = getNetwork();
    await network.fetch('/api/x', {});
    expect(fakeFetch).toHaveBeenCalledExactlyOnceWith('/api/x', {});
    expect(network.WebSocket).toBe(FakeWebSocket);
    expect(network.serviceWorker).toBe(serviceWorker);

    vi.stubGlobal('navigator', {});
    expect(getNetwork().serviceWorker).toBeNull();
  });

  it('setNetwork replaces fetch, WebSocket and serviceWorker', async () => {
    const globalFetch = vi.fn(() => Promise.resolve(new Response('{}')));
    vi.stubGlobal('fetch', globalFetch);
    const next: Network = {
      fetch: vi.fn(() => Promise.resolve(new Response('{}'))),
      WebSocket: function Other() {
        return undefined;
      } as unknown as typeof WebSocket,
      serviceWorker: null,
    };
    setNetwork(next);
    expect(getNetwork()).toBe(next);
    await getNetwork().fetch('/api/y', {});
    expect(next.fetch).toHaveBeenCalledOnce();
    expect(globalFetch).not.toHaveBeenCalled();
  });
});
