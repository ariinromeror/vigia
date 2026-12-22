import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getNetwork, setNetwork } from '../api/network.ts';
import { FakeSocket } from './fake-socket.ts';
import { createLiveClient } from './live-client.ts';

const WebSocketImpl = FakeSocket as unknown as typeof WebSocket;
const frame = (type: string, topic: string) => JSON.stringify({ type, topic });

beforeEach(() => {
  vi.useFakeTimers();
  FakeSocket.instances = [];
});
afterEach(() => {
  vi.useRealTimers();
});

it('live client resubscribes after reconnect', () => {
  const client = createLiveClient({ url: 'ws://x/api/live', onExpired: vi.fn(), WebSocketImpl });
  client.subscribe('host', vi.fn());
  client.subscribe('apps', vi.fn());
  FakeSocket.last().open();
  FakeSocket.last().drop(1006);
  vi.advanceTimersByTime(1000);
  expect(FakeSocket.instances).toHaveLength(2);
  FakeSocket.last().open();
  expect(FakeSocket.last().sent).toEqual([frame('subscribe', 'host'), frame('subscribe', 'apps')]);
});

it('live client reports 4401 as expired and does not reconnect', () => {
  const onExpired = vi.fn();
  const client = createLiveClient({ url: 'ws://x/api/live', onExpired, WebSocketImpl });
  client.subscribe('host', vi.fn());
  FakeSocket.last().open();
  FakeSocket.last().drop(4401);
  vi.advanceTimersByTime(60000);
  expect(onExpired).toHaveBeenCalledOnce();
  expect(FakeSocket.instances).toHaveLength(1);
});

it('live client unsubscribes when the last handler leaves', () => {
  const client = createLiveClient({ url: 'ws://x/api/live', onExpired: vi.fn(), WebSocketImpl });
  FakeSocket.last().open();
  const offA = client.subscribe('host', vi.fn());
  const offB = client.subscribe('host', vi.fn());
  offA();
  expect(FakeSocket.last().sent).toEqual([frame('subscribe', 'host')]);
  offB();
  expect(FakeSocket.last().sent).toEqual([
    frame('subscribe', 'host'),
    frame('unsubscribe', 'host'),
  ]);
});

it('live client uses getNetwork().WebSocket when no implementation is given', () => {
  const saved = getNetwork();
  setNetwork({ ...saved, WebSocket: WebSocketImpl });
  try {
    createLiveClient({ url: 'ws://x/api/live', onExpired: vi.fn() });
    expect(FakeSocket.instances).toHaveLength(1);
  } finally {
    setNetwork(saved);
  }
});

it.each([
  ['problems', 'problems-changed'],
  ['timeline', 'timeline-changed'],
] as const)('live client hands a %s change notice to whoever subscribed to %s', (topic, type) => {
  const client = createLiveClient({ url: 'ws://x/api/live', onExpired: vi.fn(), WebSocketImpl });
  const handler = vi.fn();
  client.subscribe(topic, handler);
  FakeSocket.last().open();
  FakeSocket.last().receive({ type });
  expect(handler).toHaveBeenCalledWith({ type });
});
