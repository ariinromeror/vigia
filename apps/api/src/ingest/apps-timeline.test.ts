import { afterEach, beforeEach, expect, it } from 'vitest';
import { timelineEvents } from '@vigia/db';
import { DEFAULT_APP_CARD } from '@vigia/shared';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signedPost } from '../../test/ingest.ts';

const APPS = '/api/internal/ingest/apps';
let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

function snapshot(state: string) {
  const app = {
    name: 'web',
    image: 'img',
    state,
    health: 'none',
    manageable: true,
    restartCount: 0,
    startedAt: null,
    cpuPct: null,
    memBytes: null,
    card: DEFAULT_APP_CARD,
  };
  return { at: new Date(t.clock.now).toISOString(), apps: [app] };
}

it('apps snapshots open and close an app-down period', async () => {
  await signedPost(t, APPS, snapshot('running'));
  t.clock.now += 1000;
  await signedPost(t, APPS, snapshot('exited'));
  let rows = await t.db.select().from(timelineEvents);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ kind: 'app-down', refId: 'container:web', appName: 'web' });
  expect(rows[0]?.endedAt).toBeNull();

  t.clock.now += 1000;
  const res = await signedPost(t, APPS, snapshot('running'));
  expect(res.statusCode).toBe(204);
  rows = await t.db.select().from(timelineEvents);
  expect(rows[0]?.endedAt).toEqual(new Date(t.clock.now));
});
