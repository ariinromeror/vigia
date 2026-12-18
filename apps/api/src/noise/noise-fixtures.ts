import { createHash } from 'node:crypto';
import { errorEvents, noiseRules, problems, servers } from '@vigia/db';
import type { Db } from '@vigia/db';

let counter = 0;
const unique = () => String((counter += 1));

export async function firstServerId(db: Db): Promise<string> {
  const [row] = await db.select().from(servers);
  if (!row) throw new Error('test: no server');
  return row.id;
}

/** A rule row. Defaults to an active container rule for `shop` that matches `ERROR boom`. */
export async function insertRule(
  db: Db,
  serverId: string,
  over: Partial<typeof noiseRules.$inferInsert> = {},
): Promise<string> {
  const [row] = await db
    .insert(noiseRules)
    .values({
      serverId,
      source: 'container',
      subject: 'shop',
      pattern: 'ERROR boom',
      reason: 'known noise',
      status: 'active',
      proposedBy: 'test',
      ...over,
    })
    .returning();
  if (!row) throw new Error('test: rule insert returned no row');
  return row.id;
}

export interface FixtureEvent {
  source?: string;
  kind?: string;
  app?: string | null;
  unit?: string | null;
  message?: string;
  at?: Date;
}

/** An open problem with one stored event, the problem's latest. Extra events come from `more`. */
export async function insertProblemWithEvent(
  db: Db,
  serverId: string,
  over: Partial<typeof problems.$inferInsert> = {},
  event: FixtureEvent = {},
  more: FixtureEvent[] = [],
): Promise<string> {
  const n = unique();
  const at = event.at ?? new Date('2026-12-11T10:00:00.000Z');
  const [row] = await db
    .insert(problems)
    .values({
      serverId,
      fingerprint: `fp-${n}`,
      source: event.source ?? 'container',
      kind: event.kind ?? 'app-error',
      title: event.message ?? 'ERROR boom',
      sample: event.message ?? 'ERROR boom',
      apps: event.app === null ? [] : [event.app ?? 'shop'],
      count: 1 + more.length,
      firstSeen: at,
      lastSeen: at,
      ...over,
    })
    .returning();
  if (!row) throw new Error('test: problem insert returned no row');
  for (const e of [...more, event]) {
    await db.insert(errorEvents).values({
      serverId,
      problemId: row.id,
      eventKey: createHash('sha256').update(`${n}-${unique()}`).digest('hex'),
      at: e.at ?? at,
      source: e.source ?? 'container',
      kind: e.kind ?? 'app-error',
      appName: e.app === undefined ? 'shop' : e.app,
      unit: e.unit ?? null,
      message: e.message ?? 'ERROR boom',
    });
  }
  return row.id;
}
