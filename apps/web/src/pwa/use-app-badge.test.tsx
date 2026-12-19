import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeSocket } from '../live/fake-socket.ts';
import { LiveProvider } from '../live/live-provider.tsx';
import { SessionContext, type SessionValue } from '../session/session-context.ts';
import { SESSION } from '../test/session-fixture.ts';
import { useAppBadge } from './use-app-badge.ts';

const WebSocketImpl = FakeSocket as unknown as typeof WebSocket;
const session: SessionValue = {
  status: 'authenticated',
  session: SESSION,
  expired: false,
  signIn: () => Promise.resolve(),
  signInWithPasskey: () => Promise.resolve(),
  signOut: () => Promise.resolve(),
  adopt: () => undefined,
};

function Probe() {
  useAppBadge();
  return null;
}

function mount() {
  render(
    <SessionContext value={session}>
      <LiveProvider WebSocketImpl={WebSocketImpl}>
        <Probe />
      </LiveProvider>
    </SessionContext>,
  );
}

function stubPhone(standalone: boolean, withBadge = true) {
  const setAppBadge = vi.fn(() => Promise.resolve());
  const clearAppBadge = vi.fn(() => Promise.resolve());
  vi.stubGlobal('navigator', {
    userAgent: 'test',
    standalone,
    ...(withBadge ? { setAppBadge, clearAppBadge } : {}),
  });
  vi.stubGlobal('matchMedia', () => ({ matches: standalone, addEventListener: () => undefined }));
  return { setAppBadge, clearAppBadge };
}

beforeEach(() => {
  FakeSocket.instances = [];
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useAppBadge', () => {
  it('a browser tab does not subscribe', () => {
    stubPhone(false);
    mount();
    act(() => {
      FakeSocket.last().open();
    });
    expect(FakeSocket.last().sent).toEqual([]);
  });

  it('an app without badge support does not subscribe', () => {
    stubPhone(true, false);
    mount();
    act(() => {
      FakeSocket.last().open();
    });
    expect(FakeSocket.last().sent).toEqual([]);
  });

  it('the installed app shows the number and updates it', async () => {
    const { setAppBadge, clearAppBadge } = stubPhone(true);
    mount();
    act(() => {
      FakeSocket.last().open();
    });
    expect(FakeSocket.last().sent).toContain(JSON.stringify({ type: 'subscribe', topic: 'traffic-light' }));
    await act(async () => {
      FakeSocket.last().receive({
        type: 'traffic-light',
        data: { level: 'red', reasons: [{ code: 'problem-critical', subject: 'web' }, { code: 'problems-open', value: 2 }] },
      });
      await Promise.resolve();
    });
    expect(setAppBadge).toHaveBeenLastCalledWith(3);
    await act(async () => {
      FakeSocket.last().receive({ type: 'traffic-light', data: { level: 'green', reasons: [] } });
      await Promise.resolve();
    });
    expect(clearAppBadge).toHaveBeenCalled();
  });
});
