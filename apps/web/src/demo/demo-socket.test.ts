import { LiveServerMessage } from '@vigia/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLanguage } from '../i18n/index.ts';
import { createLiveClient } from '../live/live-client.ts';
import { DemoSocket, DemoWebSocket } from './demo-socket.ts';

const WebSocketImpl = DemoWebSocket;
const frame = (type: string, topic: string) => JSON.stringify({ type, topic });

/** A socket plus every message it sent out, each checked against the shared schema. */
function openSocket() {
  const socket = new DemoSocket('ws://demo.invalid/api/live');
  const messages: LiveServerMessage[] = [];
  socket.onmessage = (event) => {
    const parsed = LiveServerMessage.safeParse(JSON.parse(event.data));
    expect(parsed.success).toBe(true);
    if (parsed.success) messages.push(parsed.data);
  };
  vi.advanceTimersByTime(0);
  return { socket, messages };
}

beforeEach(() => {
  vi.useFakeTimers({ now: Date.UTC(2026, 11, 14, 10, 7, 13) });
});
afterEach(() => {
  applyLanguage('es');
  vi.useRealTimers();
});

describe('DemoSocket', () => {
  it('opens by itself on the next tick', () => {
    const socket = new DemoSocket('ws://demo.invalid/api/live');
    const onopen = vi.fn();
    socket.onopen = onopen;
    expect(socket.readyState).toBe(0);
    vi.advanceTimersByTime(0);
    expect(socket.readyState).toBe(1);
    expect(onopen).toHaveBeenCalledOnce();
  });

  it('has the WebSocket state constants', () => {
    expect([DemoSocket.CONNECTING, DemoSocket.OPEN, DemoSocket.CLOSING, DemoSocket.CLOSED]).toEqual([0, 1, 2, 3]);
  });

  it('DemoSocket feeds createLiveClient host messages', () => {
    const client = createLiveClient({ url: 'ws://demo.invalid/api/live', onExpired: vi.fn(), WebSocketImpl });
    const handler = vi.fn();
    client.subscribe('host', handler);
    expect(client.getStatus()).toBe('connecting');
    vi.advanceTimersByTime(0);
    expect(client.getStatus()).toBe('open');
    vi.advanceTimersByTime(1);
    expect(handler, 'the first status comes at once, so no screen opens empty').toHaveBeenCalledOnce();
    vi.advanceTimersByTime(5000);
    expect(handler).toHaveBeenCalledTimes(2);
    expect(handler.mock.calls[0]?.[0]).toMatchObject({ type: 'host', data: { cpuPct: expect.any(Number) as number } });
    client.close();
  });

  it('a screen that subscribes when the socket is already open still gets the first status', () => {
    const client = createLiveClient({ url: 'ws://demo.invalid/api/live', onExpired: vi.fn(), WebSocketImpl });
    vi.advanceTimersByTime(0);
    const handler = vi.fn();
    client.subscribe('host', handler);
    vi.advanceTimersByTime(0);
    expect(handler).toHaveBeenCalledOnce();
    client.close();
  });

  it('host sends a status at once and then every 5 s with small variations', () => {
    const { socket, messages } = openSocket();
    socket.send(frame('subscribe', 'host'));
    vi.advanceTimersByTime(15_000);
    expect(messages.map((message) => message.type)).toEqual(['host', 'host', 'host', 'host']);
    const cpu = messages.map((message) => (message.type === 'host' ? message.data.cpuPct : -1));
    expect(new Set(cpu).size).toBeGreaterThan(1);
    expect(cpu.every((value) => Math.abs(value - 14) <= 6)).toBe(true);
  });

  it('logs:<app> sends an example line every 3 s for that app', () => {
    const { socket, messages } = openSocket();
    socket.send(frame('subscribe', 'logs:nube'));
    vi.advanceTimersByTime(9000);
    expect(messages).toHaveLength(3);
    expect(messages[0]).toMatchObject({ type: 'log', app: 'nube', line: { text: 'worker restarted' } });
  });

  it('apps sends the containers at once and then every 5 s', () => {
    const { socket, messages } = openSocket();
    socket.send(frame('subscribe', 'apps'));
    vi.advanceTimersByTime(5000);
    expect(messages.map((m) => m.type)).toEqual(['apps', 'apps']);
    const first = messages[0];
    expect(first?.type === 'apps' && first.data.apps.filter((a) => a.state === 'running')).toHaveLength(3);
  });

  it('unsubscribing from apps before the first send sends nothing', () => {
    const { socket, messages } = openSocket();
    socket.send(frame('subscribe', 'apps'));
    socket.send(frame('unsubscribe', 'apps'));
    vi.advanceTimersByTime(10_000);
    expect(messages).toEqual([]);
  });

  it('a topic with no feed makes no messages', () => {
    const { socket, messages } = openSocket();
    for (const topic of ['traffic-light', 'problems', 'timeline']) socket.send(frame('subscribe', topic));
    vi.advanceTimersByTime(60_000);
    expect(messages).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('subscribing twice does not double the messages, and unsubscribe stops them', () => {
    const { socket, messages } = openSocket();
    socket.send(frame('subscribe', 'host'));
    socket.send(frame('subscribe', 'host'));
    vi.advanceTimersByTime(5000);
    expect(messages, 'the one sent at once and the one at 5 s').toHaveLength(2);
    socket.send(frame('unsubscribe', 'host'));
    vi.advanceTimersByTime(20_000);
    expect(messages).toHaveLength(2);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('frames that are not a valid subscribe are ignored', () => {
    const { socket, messages } = openSocket();
    socket.send('not json');
    socket.send(frame('subscribe', 'nonsense'));
    vi.advanceTimersByTime(20_000);
    expect(messages).toEqual([]);
  });

  it('close stops the timers', () => {
    const { socket, messages } = openSocket();
    const onclose = vi.fn();
    socket.onclose = onclose;
    socket.send(frame('subscribe', 'host'));
    socket.send(frame('subscribe', 'logs:blog'));
    vi.advanceTimersByTime(5000);
    const before = messages.length;
    socket.close();
    vi.advanceTimersByTime(60_000);
    expect(messages).toHaveLength(before);
    expect(vi.getTimerCount()).toBe(0);
    expect(socket.readyState).toBe(3);
    expect(onclose).toHaveBeenCalledOnce();
    expect(onclose).toHaveBeenCalledWith({ code: 1000 });
  });

  it('a language change tells the screens that are listening to reload', () => {
    const { socket, messages } = openSocket();
    socket.send(frame('subscribe', 'problems'));
    socket.send(frame('subscribe', 'timeline'));
    applyLanguage('en');
    expect(messages.map((m) => m.type)).toEqual(['problems-changed', 'timeline-changed']);
    socket.close();
  });

  it('a language change sends the apps again at once, in the new language', () => {
    const { socket, messages } = openSocket();
    socket.send(frame('subscribe', 'apps'));
    vi.advanceTimersByTime(0);
    applyLanguage('en');
    const last = messages.at(-1);
    expect(messages).toHaveLength(2);
    expect(last?.type === 'apps' && last.data.apps.map((a) => a.card.group)).toContain('Network');
    socket.close();
  });

  it('a language change sends nothing without a subscription, or after close', () => {
    const { socket, messages } = openSocket();
    socket.send(frame('subscribe', 'problems'));
    socket.send(frame('unsubscribe', 'problems'));
    applyLanguage('en');
    socket.send(frame('subscribe', 'timeline'));
    socket.close();
    applyLanguage('es');
    expect(messages).toEqual([]);
  });

  it('closing before the first tick never opens the socket', () => {
    const socket = new DemoSocket('ws://demo.invalid/api/live');
    const onopen = vi.fn();
    socket.onopen = onopen;
    socket.close();
    vi.advanceTimersByTime(10);
    expect(onopen).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('closing the live client closes the demo socket and leaves no timers', () => {
    const client = createLiveClient({ url: 'ws://demo.invalid/api/live', onExpired: vi.fn(), WebSocketImpl });
    client.subscribe('host', vi.fn());
    vi.advanceTimersByTime(0);
    client.close();
    expect(vi.getTimerCount()).toBe(0);
  });
});
