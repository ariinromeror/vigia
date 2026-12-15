import { ProblemNote } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { DEMO_PROBLEM_IDS } from '../data/problems.ts';
import { demoWorld } from './test-support.ts';

const [MEMORY_ID, OOM_ID] = DEMO_PROBLEM_IDS;

describe('problem notes and explanation routes', () => {
  it('the first problem already has a note that passes its schema', async () => {
    const { call } = demoWorld();
    expect(ProblemNote.safeParse((await call('GET', `/api/problems/${MEMORY_ID}/note`)).body).success).toBe(true);
  });

  it('a problem without a note answers 404 NOTE_NOT_FOUND', async () => {
    const { call } = demoWorld();
    expect(await call('GET', `/api/problems/${OOM_ID}/note`)).toEqual({ status: 404, body: { error: 'NOTE_NOT_FOUND' } });
  });

  it('a saved note comes back on the next GET', async () => {
    const { call } = demoWorld();
    const saved = await call('PUT', `/api/problems/${OOM_ID}/note`, { body: 'Raised the memory limit.' });
    expect(saved.status).toBe(200);
    const again = await call('GET', `/api/problems/${OOM_ID}/note`);
    expect(again.body).toMatchObject({ body: 'Raised the memory limit.' });
    expect((await call('GET', `/api/problems/${OOM_ID}`)).body).toMatchObject({ hasNote: true });
  });

  it('an empty note answers 400 NOTE_INVALID', async () => {
    const { call } = demoWorld();
    expect(await call('PUT', `/api/problems/${OOM_ID}/note`, { body: '   ' })).toEqual({ status: 400, body: { error: 'NOTE_INVALID' } });
  });

  it('a deleted note is gone and hasNote goes back to false', async () => {
    const { call } = demoWorld();
    expect((await call('DELETE', `/api/problems/${MEMORY_ID}/note`)).status).toBe(204);
    expect((await call('GET', `/api/problems/${MEMORY_ID}/note`)).status).toBe(404);
    expect((await call('GET', `/api/problems/${MEMORY_ID}`)).body).toMatchObject({ hasNote: false });
  });

  it('a note of an unknown problem answers 404 PROBLEM_NOT_FOUND', async () => {
    const { call } = demoWorld();
    expect(await call('PUT', '/api/problems/nope/note', { body: 'x' })).toEqual({ status: 404, body: { error: 'PROBLEM_NOT_FOUND' } });
  });

  it('explanation follows lang', async () => {
    const { call } = demoWorld();
    const es = await call('GET', `/api/problems/${MEMORY_ID}/explanation?lang=es`);
    const en = await call('GET', `/api/problems/${MEMORY_ID}/explanation?lang=en`);
    expect((es.body as { explanation: { simple: string } }).explanation.simple).toContain('vistas previas');
    expect((en.body as { explanation: { simple: string } }).explanation.simple).toContain('previews');
  });

  it('asking for an explanation answers it ready, and an unknown problem 404', async () => {
    const { call } = demoWorld();
    const asked = await call('POST', `/api/problems/${OOM_ID}/explain?lang=en`);
    expect(asked.body).toMatchObject({ status: 'ready' });
    expect((await call('GET', '/api/problems/nope/explanation?lang=es')).status).toBe(404);
  });
});
