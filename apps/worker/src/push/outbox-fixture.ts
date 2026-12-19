import { alertOutbox, closeDb, createDb, noiseRules, problems, pushSubscriptions, runMigrations, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { sendOutbox } from './outbox-sender.ts';

export const T0 = new Date('2026-12-12T10:00:00Z');
export type Send = Parameters<typeof sendOutbox>[0]['send'];

let current: Db | undefined;

export async function setup() {
  current = await createDb({ nodeEnv: 'test' });
  await runMigrations(current);
  const [server] = await current.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  return { db: current, serverId: server.id };
}

export async function teardown(): Promise<void> {
  if (current) await closeDb(current);
  current = undefined;
}

export async function addPhones(db: Db, serverId: string, n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    await db.insert(pushSubscriptions).values({
      serverId,
      endpoint: `https://push.example/${String(i)}`,
      p256dh: 'p',
      auth: 'a',
      label: `phone ${String(i)}`,
      lang: 'es',
    });
  }
}

export async function addRow(db: Db, serverId: string, extra: Partial<typeof alertOutbox.$inferInsert> = {}) {
  const [row] = await db
    .insert(alertOutbox)
    .values({
      serverId,
      ruleId: 'app-down',
      title: 'web is down',
      body: 'It stopped answering',
      url: '/apps/web',
      tag: 'app-down:web',
      urgency: 'normal',
      createdAt: T0,
      nextTryAt: T0,
      ...extra,
    })
    .returning();
  if (!row) throw new Error('test: row not inserted');
  return row;
}

/** One problem; `muted` ties it to a real noise rule so it counts as silenced. */
export async function addProblem(
  db: Db,
  serverId: string,
  name: string,
  extra: Partial<typeof problems.$inferInsert> & { muted?: boolean } = {},
): Promise<void> {
  const { muted, ...columns } = extra;
  let mutedBy: string | undefined;
  if (muted) {
    const [rule] = await db
      .insert(noiseRules)
      .values({ serverId, source: 'container', subject: name, pattern: name, reason: 'test', proposedBy: 'test' })
      .returning();
    mutedBy = rule?.id;
  }
  await db.insert(problems).values({
    serverId,
    fingerprint: name,
    source: 'container',
    kind: 'error',
    title: name,
    sample: 's',
    count: 1,
    firstSeen: T0,
    lastSeen: T0,
    ...(mutedBy ? { mutedBy } : {}),
    ...columns,
  });
}

export function deps(db: Db, serverId: string, send: Send, now = T0) {
  const logs: string[] = [];
  return { logs, deps: { db, serverId, send, now: () => now, log: (m: string) => void logs.push(m) } };
}
