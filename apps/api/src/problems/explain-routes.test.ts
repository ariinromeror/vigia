import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { saveExplanation, setSetting, takeExplainRequests, upsertConnection } from '@vigia/db';
import { buildProblemsKit } from '../../test/problems-kit.ts';
import type { ProblemsKit } from '../../test/problems-kit.ts';

interface Answer {
  status: string;
  explanation?: { simple: string; technical: string; confidence: string; lang: string };
}

describe('explanation routes', () => {
  let k: ProblemsKit;
  beforeEach(async () => {
    k = await buildProblemsKit();
  });
  afterEach(async () => {
    await k.t.close();
  });
  const now = new Date('2026-12-13T10:00:00Z');
  const key = () => Buffer.alloc(32, 7);
  const get = async (id: string, qs = ''): Promise<Answer> =>
    (await k.send('GET', `/api/problems/${id}/explanation${qs}`)).json<Answer>();
  const saved = async (fingerprint: string, lang = 'es') =>
    saveExplanation(
      k.t.db,
      k.serverId,
      {
        fingerprint,
        lang,
        simple: 's',
        technical: 't',
        confidence: 'high',
        provider: 'groq',
        model: 'm',
      },
      now,
    );

  it('off when no AI key is saved', async () => {
    const id = await k.seed();
    expect((await get(id)).status).toBe('off');
  });

  it('pending when there is a key and no explanation yet', async () => {
    await upsertConnection(k.t.db, k.serverId, 'groq', 'gsk_TESTONLY0000', key(), now);
    const id = await k.seed();
    expect((await get(id)).status).toBe('pending');
  });

  it('no-quota when the worker reported it', async () => {
    await upsertConnection(k.t.db, k.serverId, 'groq', 'gsk_TESTONLY0000', key(), now);
    await setSetting(k.t.db, k.serverId, 'ai.status', { state: 'no-quota' }, now);
    const id = await k.seed();
    expect((await get(id)).status).toBe('no-quota');
  });

  it('ready with the text, in the requested language', async () => {
    const id = await k.seed({ fingerprint: 'fp-x' });
    await saved('fp-x', 'en');
    const ready = await get(id, '?lang=en');
    expect(ready.status).toBe('ready');
    expect(ready.explanation).toMatchObject({ simple: 's', lang: 'en' });
    expect((await get(id, '?lang=es')).status).not.toBe('ready');
  });

  it('POST queues a request for that language and answers pending', async () => {
    await upsertConnection(k.t.db, k.serverId, 'groq', 'gsk_TESTONLY0000', key(), now);
    const id = await k.seed({ fingerprint: 'fp-y' });
    const res = await k.send('POST', `/api/problems/${id}/explain?lang=en`);
    expect(res.statusCode).toBe(202);
    expect(await takeExplainRequests(k.t.db, k.serverId, now)).toEqual([
      { fingerprint: 'fp-y', lang: 'en' },
    ]);
  });

  it('unknown problem is 404 and bad language is 400', async () => {
    expect(
      (await k.send('GET', '/api/problems/00000000-0000-4000-8000-000000000000/explanation'))
        .statusCode,
    ).toBe(404);
    const id = await k.seed();
    expect((await k.send('GET', `/api/problems/${id}/explanation?lang=fr`)).statusCode).toBe(400);
  });

  it('needs a session', async () => {
    const id = await k.seed();
    expect((await k.send('GET', `/api/problems/${id}/explanation`, undefined, {})).statusCode).toBe(
      401,
    );
  });
});
