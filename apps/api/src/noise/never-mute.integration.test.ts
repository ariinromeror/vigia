import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { alertOutbox, checkResults, noiseRules, problems, servers, webChecks } from '@vigia/db';
import { DEFAULT_APP_CARD } from '@vigia/shared';
import type { RawEvent } from '@vigia/shared';
import { buildTestApp, login, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signedPost, validApps, validHost } from '../../test/ingest.ts';
import { loadEventContext } from '../problems/grouping/event-context.ts';
import { recordEvents } from '../problems/grouping/record-events.ts';
import { NO_STARTUP } from '../problems/grouping/startup-windows.ts';
import { createLatestStore } from '../ingest/latest-store.ts';
import { insertRule } from './noise-fixtures.ts';

/** One match-all rule per subject the engine must never let hide these. */
const SUBJECTS: ReadonlyArray<{ source: 'container' | 'journal'; subject: string }> = [
  { source: 'container', subject: 'shop' },
  { source: 'journal', subject: 'kernel' },
  { source: 'journal', subject: 'sshd' },
  { source: 'journal', subject: 'systemd' },
  { source: 'container', subject: 'vigia-backup-run-1' },
];

const NEVER_MUTED: ReadonlyArray<[string, Partial<RawEvent>]> = [
  ['oom-kill', { source: 'journal', kind: 'oom-kill', app: null, unit: 'kernel', message: 'Killed process 42 (node) total-vm:1024kB' }],
  ['disk-error', { source: 'journal', kind: 'disk-error', app: null, unit: 'kernel', message: 'I/O error, dev sda, sector 1' }],
  ['service-failed', { source: 'journal', kind: 'service-failed', app: null, unit: 'systemd', message: 'vigia-backup.service: Failed with result exit-code' }],
  ['ssh-failed', { source: 'journal', kind: 'ssh-failed', app: null, unit: 'sshd', message: 'Failed password for root from 203.0.113.9' }],
  ['a backup run error', { source: 'container', kind: 'app-error', app: 'vigia-backup-run-1', unit: null, message: 'ERROR dump failed' }],
  ['a heap out of memory', { source: 'container', kind: 'app-error', app: 'shop', unit: null, message: 'FATAL JavaScript heap out of memory' }],
  ['a core temperature', { source: 'journal', kind: 'system-error', app: null, unit: 'kernel', message: 'CPU0: Core temperature above threshold' }],
];

describe('a match-all rule does not mute', () => {
  let t: TestApp;
  let serverId: string;
  let ruleIds: string[];

  beforeEach(async () => {
    t = await buildTestApp();
    const [row] = await t.db.select().from(servers);
    if (!row) throw new Error('test: no server');
    serverId = row.id;
    ruleIds = [];
    for (const s of SUBJECTS) ruleIds.push(await insertRule(t.db, serverId, { ...s, pattern: '*' }));
  });
  afterEach(async () => {
    await t.close();
  });

  it.each(NEVER_MUTED)('%s stays real', async (name, over) => {
    const event: RawEvent = {
      key: createHash('sha256').update(name).digest('hex'),
      at: '2026-12-11T10:00:00.000Z',
      source: 'journal',
      kind: 'system-error',
      app: null,
      unit: null,
      message: 'x',
      fields: {},
      ...over,
    };
    const log = { error: () => undefined };
    const context = await loadEventContext(
      { db: t.db, serverId, latest: createLatestStore(), anchors: NO_STARTUP },
      log,
    );
    await recordEvents(t.db, serverId, [event], new Date('2026-12-11T10:00:30.000Z'), undefined, context);

    const rows = await t.db.select().from(problems);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ mutedBy: null, isTest: false, startupOnly: false, status: 'open' });
    const rules = await t.db.select().from(noiseRules);
    expect(rules).toHaveLength(SUBJECTS.length);
    expect(rules.map((r) => r.mutedCount)).toEqual(ruleIds.map(() => 0));
  });
});

describe('a match-all rule leaves app down, web down, disk, memory and temperature alone', () => {
  let t: TestApp;
  let serverId: string;

  beforeEach(async () => {
    t = await buildTestApp();
    const [row] = await t.db.select().from(servers);
    if (!row) throw new Error('test: no server');
    serverId = row.id;
    for (const s of SUBJECTS) await insertRule(t.db, serverId, { ...s, pattern: '*' });
  });
  afterEach(async () => {
    await t.close();
  });

  const shop = { name: 'shop', image: 'i', state: 'running', health: 'none', manageable: true, restartCount: 0, startedAt: null, cpuPct: null, memBytes: null, card: DEFAULT_APP_CARD };
  const lightReasons = async () => {
    const cookie = sessionCookie(await login(t));
    const res = await t.app.inject({ method: 'GET', url: '/api/status/traffic-light', headers: { cookie } });
    return res.json<{ reasons: { code: string; subject?: string }[] }>().reasons;
  };

  it('keeps raising each one', async () => {
    const hostBody = { ...validHost, memUsedBytes: 95, memTotalBytes: 100, diskUsedBytes: 96, diskTotalBytes: 100, tempC: 90 };
    expect((await signedPost(t, '/api/internal/ingest/host', hostBody)).statusCode).toBe(204);
    const at = new Date(t.clock.now).toISOString();
    await signedPost(t, '/api/internal/ingest/apps', { ...validApps, at, apps: [shop] });
    await signedPost(t, '/api/internal/ingest/apps', { ...validApps, at, apps: [{ ...shop, state: 'exited' }] });
    const [check] = await t.db
      .insert(webChecks)
      .values({ serverId, name: 'shop', url: 'https://shop.example.com', kind: 'container', appName: 'shop', intervalS: 60, timeoutS: 10 })
      .returning();
    if (!check) throw new Error('test: check not inserted');
    await t.db.insert(checkResults).values({ checkId: check.id, at: new Date(t.clock.now - 1000), status: 'down' });

    const outbox = await t.db.select().from(alertOutbox);
    expect(outbox.map((r) => r.ruleId)).toContain('app-down');
    const codes = (await lightReasons()).map((r) => r.code);
    expect(codes).toEqual(expect.arrayContaining(['app-stopped', 'check-down', 'disk-critical', 'memory-high', 'temp-high']));
    const rules = await t.db.select().from(noiseRules);
    expect(rules.every((r) => r.mutedCount === 0)).toBe(true);
  });
});
