import { act, render, screen } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { SessionContext, type SessionValue } from '../session/session-context.ts';
import { SESSION } from '../test/session-fixture.ts';
import { FakeSocket } from './fake-socket.ts';
import { LiveProvider } from './live-provider.tsx';
import { useLive } from './use-live.ts';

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
const host = {
  at: '2030-01-01T00:00:00.000Z',
  cpuPct: 42,
  memUsedBytes: 1,
  memTotalBytes: 2,
  swapUsedBytes: 0,
  swapTotalBytes: 0,
  diskUsedBytes: 1,
  diskTotalBytes: 2,
  load1: 0,
  load5: 0,
  load15: 0,
  netRxBps: 0,
  netTxBps: 0,
  uptimeS: 5,
  tempC: null,
  battery: null,
  smart: null,
  facts: null,
};

function Probe() {
  const { data, status } = useLive('host');
  return <p>{`${status}:${data ? String(data.cpuPct) : 'none'}`}</p>;
}

beforeEach(() => {
  FakeSocket.instances = [];
});

it('useLive returns the latest host message', () => {
  render(
    <SessionContext value={session}>
      <LiveProvider WebSocketImpl={WebSocketImpl}>
        <Probe />
      </LiveProvider>
    </SessionContext>,
  );
  expect(screen.getByText('connecting:none')).toBeInTheDocument();
  act(() => {
    FakeSocket.last().open();
  });
  act(() => {
    FakeSocket.last().receive({ type: 'host', data: host });
  });
  expect(screen.getByText('open:42')).toBeInTheDocument();
  act(() => {
    FakeSocket.last().receive({ type: 'host', data: { ...host, cpuPct: 7 } });
  });
  expect(screen.getByText('open:7')).toBeInTheDocument();
});
