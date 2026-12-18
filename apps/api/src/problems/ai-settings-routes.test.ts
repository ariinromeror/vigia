import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setSetting } from '@vigia/db';
import { buildProblemsKit } from '../../test/problems-kit.ts';
import type { ProblemsKit } from '../../test/problems-kit.ts';

interface Answer {
  language: string;
  summary: boolean;
  latest: { day: string; text: string; provider: string; access?: unknown } | null;
}

describe('AI settings route', () => {
  let k: ProblemsKit;
  beforeEach(async () => {
    k = await buildProblemsKit();
  });
  afterEach(async () => {
    await k.t.close();
  });

  const read = async () => (await k.send('GET', '/api/settings/ai')).json<Answer>();

  it('defaults to Spanish, summary off, no summary yet', async () => {
    expect(await read()).toEqual({ language: 'es', summary: false, latest: null });
  });

  it('saves language and summary, and returns the latest summary', async () => {
    const put = await k.send('PUT', '/api/settings/ai', { language: 'en', summary: true });
    expect(put.statusCode).toBe(200);
    const latest = { day: '2026-12-13', text: 'All calm.', provider: 'groq' };
    await setSetting(k.t.db, k.serverId, 'ai.summary-latest', latest, new Date());
    expect(await read()).toEqual({ language: 'en', summary: true, latest });
  });

  it('returns the login counts of the latest summary when it has them', async () => {
    const access = { panelOk: 3, panelFailed: 1, sshOk: 2, sshFailed: 0 };
    const latest = { day: '2026-12-13', text: 'All calm.', provider: 'groq', access };
    await setSetting(k.t.db, k.serverId, 'ai.summary-latest', latest, new Date());
    expect((await read()).latest).toEqual(latest);
  });

  it('accepts one field alone', async () => {
    await k.send('PUT', '/api/settings/ai', { summary: true });
    expect(await read()).toMatchObject({ language: 'es', summary: true });
  });

  it('refuses an unknown language with a named error', async () => {
    const res = await k.send('PUT', '/api/settings/ai', { language: 'fr' });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: 'AI_SETTINGS_INVALID' });
  });
});
