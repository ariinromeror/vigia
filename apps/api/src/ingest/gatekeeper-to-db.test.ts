import { afterEach, beforeEach, expect, it } from 'vitest';
import { appMetricMinutes } from '@vigia/db';
import { createUsageTracker } from '../../../gatekeeper/src/docker/app-usage.ts';
import {
  USAGE_MAX_AGE_MS,
  createAppsSampler,
} from '../../../gatekeeper/src/docker/apps-sampler.ts';
import {
  type FakeDocker,
  type FakeRoutes,
  dockerFixture,
  startFakeDocker,
} from '../../../gatekeeper/src/test/docker-fake.ts';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signedPost } from '../../test/ingest.ts';

const APP = 'vigia-sample-app-1';
const STATS = `GET /containers/${APP}/stats?stream=false&one-shot=true`;
const MEM = 104857600 - 4857600;

let t: TestApp;
let fake: FakeDocker | undefined;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
  await fake?.close();
  fake = undefined;
});

/** One Docker answer to "stats", with these cpu counters. */
const reading = (total: number, system: number) => ({
  status: 200,
  body: {
    ...(dockerFixture('stats-vigia-api.json') as object),
    cpu_stats: { cpu_usage: { total_usage: total }, system_cpu_usage: system },
  },
});

it('gatekeeper readings end as rows of app_metric_minutes', async () => {
  const routes: FakeRoutes = {
    'GET /containers/json?all=1': {
      status: 200,
      body: [{ Names: [`/${APP}`], Image: 'vigia/sample:1', State: 'running' }],
    },
    [`GET /containers/${APP}/json`]: {
      status: 200,
      body: dockerFixture('inspect-sample-app.json'),
    },
  };
  fake = await startFakeDocker(routes);
  const clock = { now: 0 };
  const sample = createAppsSampler({
    socket: fake.socket,
    tracker: createUsageTracker(USAGE_MAX_AGE_MS),
    now: () => clock.now,
    log: () => undefined,
  });
  const report = async (time: string, total: number, system: number) => {
    routes[STATS] = reading(total, system);
    clock.now = Date.parse(`2026-12-17T${time}Z`);
    const res = await signedPost(t, '/api/internal/ingest/apps', await sample());
    expect(res.statusCode).toBe(204);
  };

  await report('10:00:05', 1e9, 100e9);
  await report('10:01:05', 4e9, 220e9);
  await report('10:02:05', 5e9, 340e9);

  // 10:00 has no row: without a second reading there is no cpu figure to store.
  const rows = await t.db.select().from(appMetricMinutes);
  expect(rows).toMatchObject([
    { appName: APP, minute: new Date('2026-12-17T10:01:00Z'), memAvg: MEM },
  ]);
  expect(rows[0]?.cpuAvg).toBeCloseTo(2.5, 4);
});
