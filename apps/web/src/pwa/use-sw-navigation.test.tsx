import { renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { act } from 'react';
import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getNetwork, setNetwork } from '../api/network.ts';
import { useSwNavigation } from './use-sw-navigation.ts';

function useBoth() {
  useSwNavigation();
  return useLocation().pathname;
}

function send(data: unknown) {
  act(() => {
    navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data }));
  });
}

describe('useSwNavigation', () => {
  const target = new EventTarget();
  Object.defineProperty(navigator, 'serviceWorker', { value: target, configurable: true });

  const setup = () =>
    renderHook(useBoth, { wrapper: ({ children }) => <MemoryRouter initialEntries={['/settings']}>{children}</MemoryRouter> });

  it('goes to the page the service worker asks for', () => {
    const { result } = setup();
    send({ type: 'vigia:navigate', url: '/problems/42' });
    expect(result.current).toBe('/problems/42');
  });

  it('ignores absolute urls and other messages', () => {
    const { result } = setup();
    send({ type: 'vigia:navigate', url: 'https://evil.com' });
    send({ type: 'vigia:navigate', url: '//evil.com' });
    send({ type: 'other', url: '/timeline' });
    expect(result.current).toBe('/settings');
  });

  it('on start goes to the page saved by the service worker and clears it', async () => {
    const del = vi.fn(() => Promise.resolve(true));
    const match = vi.fn(() => Promise.resolve(new Response('/problems/7')));
    vi.stubGlobal('caches', { open: () => Promise.resolve({ match, delete: del }) });
    const { result } = setup();
    await waitFor(() => {
      expect(result.current).toBe('/problems/7');
    });
    expect(del).toHaveBeenCalledWith('/pending-nav');
    vi.unstubAllGlobals();
  });
});

describe('useSwNavigation network door', () => {
  const savedNetwork = getNetwork();
  afterEach(() => {
    setNetwork(savedNetwork);
  });

  it('listens on nothing when the network has no service worker', () => {
    const listen = vi.spyOn(navigator.serviceWorker, 'addEventListener');
    setNetwork({ ...getNetwork(), serviceWorker: null });
    renderHook(useBoth, { wrapper: ({ children }) => <MemoryRouter>{children}</MemoryRouter> });
    expect(listen).not.toHaveBeenCalled();
    listen.mockRestore();
  });
});
