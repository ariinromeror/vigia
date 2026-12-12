import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { usePush } from './use-push.ts';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit Safari/604.1';

function stubEnvironment(options: {
  userAgent: string;
  standalone: boolean;
  permission?: NotificationPermission;
  subscription?: object | null;
  withPush?: boolean;
}) {
  const registration = {
    pushManager: { getSubscription: () => Promise.resolve(options.subscription ?? null) },
  };
  vi.stubGlobal('navigator', {
    userAgent: options.userAgent,
    languages: ['es'],
    standalone: options.standalone,
    serviceWorker: { ready: Promise.resolve(registration) },
  });
  vi.stubGlobal('matchMedia', () => ({
    matches: options.standalone,
    addEventListener: () => undefined,
  }));
  if (options.withPush !== false) {
    vi.stubGlobal('PushManager', function PushManager() {
      return undefined;
    });
    vi.stubGlobal('Notification', { permission: options.permission ?? 'default' });
  }
}

describe('usePush', () => {
  it('iphone safari tab needs install', async () => {
    stubEnvironment({ userAgent: IPHONE, standalone: false, withPush: false });
    const { result } = renderHook(() => usePush());
    await waitFor(() => {
      expect(result.current.status).toBe('needs-install');
    });
  });

  it('standalone with permission granted and subscription is on', async () => {
    stubEnvironment({
      userAgent: IPHONE,
      standalone: true,
      permission: 'granted',
      subscription: { endpoint: 'https://push.example/1' },
    });
    const { result } = renderHook(() => usePush());
    await waitFor(() => {
      expect(result.current.status).toBe('on');
    });
  });

  it('denied permission shows how to allow it', async () => {
    stubEnvironment({ userAgent: IPHONE, standalone: true, permission: 'denied' });
    const { result } = renderHook(() => usePush());
    await waitFor(() => {
      expect(result.current.status).toBe('denied');
    });
  });
});
