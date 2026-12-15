import { TimelineEvent } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { demoWorld, TEST_NOW } from './test-support.ts';

type Reply = { events: unknown[]; truncated: boolean };
const from = (days: number) => encodeURIComponent(new Date(TEST_NOW - days * 86_400_000).toISOString());

describe('timeline route', () => {
  it('events pass the shared schema', async () => {
    const { call } = demoWorld();
    const body = (await call('GET', `/api/timeline?from=${from(7)}`)).body as Reply;
    expect(body.truncated).toBe(false);
    expect(body.events).toHaveLength(5);
    expect(body.events.every((event) => TimelineEvent.safeParse(event).success)).toBe(true);
  });

  it('from cuts the older events', async () => {
    const { call } = demoWorld();
    const body = (await call('GET', `/api/timeline?from=${from(1)}`)).body as Reply;
    expect(body.events).toHaveLength(3);
  });

  it('filters by kind (repeated), app and text', async () => {
    const { call } = demoWorld();
    const kinds = (await call('GET', `/api/timeline?from=${from(7)}&kind=app-down&kind=ssh-login`)).body as Reply;
    expect(kinds.events).toHaveLength(2);
    const app = (await call('GET', `/api/timeline?from=${from(7)}&app=nube`)).body as Reply;
    expect(app.events).toHaveLength(1);
    const text = (await call('GET', `/api/timeline?from=${from(7)}&q=sample`)).body as Reply;
    expect(text.events).toHaveLength(1);
  });

  it('a from that is not a date answers 400 TIMELINE_INVALID', async () => {
    const { call } = demoWorld();
    expect(await call('GET', '/api/timeline?from=yesterday')).toEqual({ status: 400, body: { error: 'TIMELINE_INVALID' } });
  });
});
