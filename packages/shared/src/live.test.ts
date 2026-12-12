import { describe, expect, it } from 'vitest';
import { LiveClientMessage, LiveServerMessage, LiveTopic, TrafficLight } from './live.ts';

const host = {
  at: '2026-12-11T10:00:00.000Z',
  cpuPct: 25,
  memUsedBytes: 1,
  memTotalBytes: 2,
  swapUsedBytes: 0,
  swapTotalBytes: 0,
  diskUsedBytes: 1,
  diskTotalBytes: 2,
  load1: 0.1,
  load5: 0.2,
  load15: 0.3,
  netRxBps: 0,
  netTxBps: 0,
  uptimeS: 100,
  tempC: null,
  battery: null,
  smart: null,
};

describe('LiveTopic', () => {
  it.each(['host', 'apps', 'traffic-light', 'problems', 'timeline', 'logs:web', 'logs:my-app_1.x'])('accepts %s', (topic) => {
    expect(LiveTopic.safeParse(topic).success).toBe(true);
  });

  it.each(['foo', 'logs:../x', 'logs:', 'logs:a b', 'Host', ''])('rejects %s', (topic) => {
    expect(LiveTopic.safeParse(topic).success).toBe(false);
  });
});

describe('LiveClientMessage', () => {
  it('accepts subscribe and unsubscribe', () => {
    expect(LiveClientMessage.safeParse({ type: 'subscribe', topic: 'host' }).success).toBe(true);
    expect(LiveClientMessage.safeParse({ type: 'unsubscribe', topic: 'logs:web' }).success).toBe(
      true,
    );
  });

  it('rejects an odd topic', () => {
    expect(LiveClientMessage.safeParse({ type: 'subscribe', topic: 'logs:../x' }).success).toBe(
      false,
    );
  });

  it('rejects extra fields and unknown types', () => {
    expect(
      LiveClientMessage.safeParse({ type: 'subscribe', topic: 'host', extra: 1 }).success,
    ).toBe(false);
    expect(LiveClientMessage.safeParse({ type: 'ping', topic: 'host' }).success).toBe(false);
  });
});

describe('TrafficLight', () => {
  it('accepts a level with and without reasons', () => {
    expect(TrafficLight.safeParse({ level: 'green', reasons: [] }).success).toBe(true);
    const red = { level: 'red', reasons: [{ code: 'disk-critical', value: 96 }] };
    expect(TrafficLight.safeParse(red).success).toBe(true);
  });

  it('rejects an unknown reason code', () => {
    const bad = { level: 'red', reasons: [{ code: 'nope' }] };
    expect(TrafficLight.safeParse(bad).success).toBe(false);
  });
});

describe('LiveServerMessage', () => {
  it('accepts every message kind', () => {
    const messages = [
      { type: 'host', data: host },
      { type: 'apps', data: { at: host.at, apps: [] } },
      { type: 'traffic-light', data: { level: 'yellow', reasons: [{ code: 'internet-down', since: host.at }] } },
      { type: 'log', app: 'web', line: { at: host.at, stream: 'stdout', text: 'hi' } },
      { type: 'problems-changed' },
      { type: 'timeline-changed' },
      { type: 'error', code: 'bad-topic' },
    ];
    for (const m of messages) expect(LiveServerMessage.safeParse(m).success).toBe(true);
  });

  it('rejects an unknown type and a wrong payload', () => {
    expect(LiveServerMessage.safeParse({ type: 'nope' }).success).toBe(false);
    expect(LiveServerMessage.safeParse({ type: 'host', data: { cpuPct: 1 } }).success).toBe(false);
  });
});
