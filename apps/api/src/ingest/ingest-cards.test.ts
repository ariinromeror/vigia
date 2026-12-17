import { afterEach, beforeEach, expect, it } from 'vitest';
import { appCards } from '@vigia/db';
import { DEFAULT_APP_CARD } from '@vigia/shared';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signedPost, validApps } from '../../test/ingest.ts';

let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

const APPS = '/api/internal/ingest/apps';
// As an older gatekeeper sends it: no card.
const webApp = {
  name: 'web',
  image: 'i',
  state: 'running',
  health: 'none',
  manageable: true,
  restartCount: 0,
  startedAt: null,
  cpuPct: null,
  memBytes: null,
};

it('the card of an app reaches the table', async () => {
  const card = { ...DEFAULT_APP_CARD, name: 'My web', kind: 'test', group: 'Casa' };
  await signedPost(t, APPS, { ...validApps, apps: [{ ...webApp, card }] });
  expect(await t.db.select().from(appCards)).toMatchObject([
    { appName: 'web', displayName: 'My web', kind: 'test', groupName: 'Casa', manageable: true },
  ]);
});

it('a snapshot without cards still answers 204', async () => {
  const res = await signedPost(t, APPS, { ...validApps, apps: [webApp] });
  expect(res.statusCode).toBe(204);
  expect(await t.db.select().from(appCards)).toMatchObject([
    { appName: 'web', displayName: null, kind: 'real', groupName: null },
  ]);
});
