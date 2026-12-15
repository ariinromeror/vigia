import { afterEach, describe, expect, it, vi } from 'vitest';
import { getNetwork, setNetwork } from '../api/network.ts';
import { registerServiceWorker } from './register-sw.ts';

const savedNetwork = getNetwork();
afterEach(() => {
  setNetwork(savedNetwork);
});

describe('registerServiceWorker', () => {
  it('registers /sw.js on the network service worker', () => {
    const register = vi.fn(() => Promise.resolve({}));
    setNetwork({
      ...getNetwork(),
      serviceWorker: { register } as unknown as ServiceWorkerContainer,
    });
    registerServiceWorker();
    expect(register).toHaveBeenCalledExactlyOnceWith('/sw.js');
  });

  it('does nothing when the network has no service worker', () => {
    const register = vi.fn(() => Promise.resolve({}));
    vi.stubGlobal('navigator', { serviceWorker: { register } });
    setNetwork({ ...getNetwork(), serviceWorker: null });
    registerServiceWorker();
    expect(register).not.toHaveBeenCalled();
  });
});
