import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { problemNotes, problems } from '@vigia/db';
import { eq } from 'drizzle-orm';
import { buildProblemsKit } from '../../../test/problems-kit.ts';
import type { ProblemsKit } from '../../../test/problems-kit.ts';
import { ORIGIN } from '../../../test/app.ts';

const XSS = '<img src=x onerror=alert(1)>';

describe('notes routes', () => {
  let k: ProblemsKit;
  let id: string;
  beforeEach(async () => {
    k = await buildProblemsKit();
    id = await k.seed();
  });
  afterEach(async () => {
    await k.t.close();
  });
  const put = (body: unknown) => k.send('PUT', `/api/problems/${id}/note`, body);

  it('put then get returns the note', async () => {
    const saved = await put({ body: `  ${XSS}  ` });
    expect(saved.statusCode).toBe(200);
    const res = await k.send('GET', `/api/problems/${id}/note`);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toStrictEqual({ body: XSS, updatedAt: new Date(k.t.clock.now).toISOString() });
    await put({ body: 'second' });
    expect((await k.send('GET', `/api/problems/${id}/note`)).json()).toMatchObject({ body: 'second' });
  });

  it('problem detail has no note text, only hasNote', async () => {
    await put({ body: 'secret words' });
    const res = await k.send('GET', `/api/problems/${id}`);
    expect(res.json()).toMatchObject({ hasNote: true });
    expect(res.body).not.toContain('secret words');
    const list = await k.send('GET', '/api/problems');
    expect(list.body).not.toContain('secret words');
  });

  it('note over 4000 is 400 NOTE_INVALID', async () => {
    for (const body of ['x'.repeat(4001), '   ', 5]) {
      const res = await put({ body });
      expect(res.statusCode).toBe(400);
      expect(res.json()).toStrictEqual({ error: 'NOTE_INVALID' });
    }
    expect((await put({ body: 'x'.repeat(4000) })).statusCode).toBe(200);
  });

  it('get and delete answer 404 NOTE_NOT_FOUND without a note', async () => {
    for (const method of ['GET', 'DELETE'] as const) {
      const res = await k.send(method, `/api/problems/${id}/note`);
      expect(res.statusCode).toBe(404);
      expect(res.json()).toStrictEqual({ error: 'NOTE_NOT_FOUND' });
    }
  });

  it('unknown problem is 404 PROBLEM_NOT_FOUND', async () => {
    for (const bad of ['nope', '00000000-0000-4000-8000-000000000000']) {
      const res = await k.send('PUT', `/api/problems/${bad}/note`, { body: 'a' });
      expect(res.statusCode).toBe(404);
      expect(res.json()).toStrictEqual({ error: 'PROBLEM_NOT_FOUND' });
    }
  });

  it('delete removes the note; put and delete need csrf', async () => {
    await put({ body: 'a' });
    const noCsrf = { cookie: k.cookie, origin: ORIGIN };
    expect((await k.send('PUT', `/api/problems/${id}/note`, { body: 'b' }, noCsrf)).statusCode).toBe(403);
    expect((await k.send('DELETE', `/api/problems/${id}/note`, undefined, noCsrf)).statusCode).toBe(403);
    expect((await k.send('DELETE', `/api/problems/${id}/note`)).statusCode).toBe(204);
    expect((await k.send('GET', `/api/problems/${id}/note`)).statusCode).toBe(404);
  });

  it('requires session (401)', async () => {
    expect((await k.send('GET', `/api/problems/${id}/note`, undefined, {})).statusCode).toBe(401);
  });

  it('deleting the problem deletes the note', async () => {
    await put({ body: 'a' });
    await k.t.db.delete(problems).where(eq(problems.id, id));
    expect(await k.t.db.select().from(problemNotes)).toHaveLength(0);
  });
});
