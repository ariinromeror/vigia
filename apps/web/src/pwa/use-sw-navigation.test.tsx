import { renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { act } from 'react';
import { describe, expect, it } from 'vitest';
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
});
