import { HostStatus, TrafficLight } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { demoWorld, TEST_NOW } from './test-support.ts';

describe('host routes', () => {
  it('host status passes its shared schema and carries receivedAt', async () => {
    const { call } = demoWorld();
    const reply = await call('GET', '/api/host/status');
    const body = reply.body as { status: unknown; receivedAt: string };
    expect(reply.status).toBe(200);
    expect(HostStatus.safeParse(body.status).success).toBe(true);
    expect(Date.parse(body.receivedAt)).toBe(TEST_NOW);
  });

  it('the light says three open problems, as many as the real list, and follows a resolved one', async () => {
    const { call } = demoWorld();
    const light = TrafficLight.parse((await call('GET', '/api/status/traffic-light')).body);
    expect(light).toEqual({ level: 'yellow', reasons: [{ code: 'problems-open', value: 3 }] });
    await call('PATCH', '/api/problems/00000000-0000-4000-8000-000000000001', { status: 'resolved' });
    const after = TrafficLight.parse((await call('GET', '/api/status/traffic-light')).body);
    expect(after.reasons).toEqual([{ code: 'problems-open', value: 2 }]);
  });

  it('host history follows the asked range', async () => {
    const { call } = demoWorld();
    const hour = (await call('GET', '/api/metrics/host?range=1h')).body as { range: string; points: unknown[] };
    expect(hour.range).toBe('1h');
    expect(hour.points).toHaveLength(60);
  });

  it('host history without a range, or with a bad one, answers 24h', async () => {
    const { call } = demoWorld();
    expect(((await call('GET', '/api/metrics/host')).body as { range: string }).range).toBe('24h');
    expect(((await call('GET', '/api/metrics/host?range=9y')).body as { range: string }).range).toBe('24h');
  });
});
