import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sessions, users } from '@vigia/db';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { peekSession } from './peek-session.ts';
import { createSession } from './sessions.ts';

const MIN = 60_000;
const HOUR = 60 * MIN;

describe('peekSession', () => {
  let t: TestApp;
  let token: string;
  let startMs: number;

  beforeEach(async () => {
    t = await buildTestApp();
    startMs = t.clock.now;
    const [user] = await t.db.select().from(users);
    if (!user) throw new Error('test: no user seeded');
    token = (await createSession(t.db, user.id, startMs, { ip: '127.0.0.1', userAgent: null }))
      .token;
  });
  afterEach(async () => {
    await t.close();
  });

  it('returns the session and leaves lastSeenAt untouched', async () => {
    const ctx = await peekSession(t.db, token, startMs + 10 * MIN);
    expect(ctx?.username).toBe('arin');
    const rows = await t.db.select().from(sessions);
    expect(rows[0]?.lastSeenAt.getTime()).toBe(startMs);
  });

  it('returns null after 31 idle minutes and keeps the row', async () => {
    expect(await peekSession(t.db, token, startMs + 31 * MIN)).toBeNull();
    expect(await t.db.select().from(sessions)).toHaveLength(1);
  });

  it('returns null after 12 hours', async () => {
    expect(await peekSession(t.db, token, startMs + 12 * HOUR + MIN)).toBeNull();
  });

  it('returns null for an unknown token', async () => {
    expect(await peekSession(t.db, 'not-a-real-token', startMs)).toBeNull();
  });
});
