import { NotifySettings } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { demoWorld } from './test-support.ts';

describe('notify and AI settings routes', () => {
  it('notify settings pass the shared schema', async () => {
    const { call } = demoWorld();
    expect(NotifySettings.safeParse((await call('GET', '/api/settings/notify')).body).success).toBe(true);
  });

  it('the notify switch is saved and comes back on the next GET', async () => {
    const { call } = demoWorld();
    await call('PUT', '/api/settings/notify', { enabled: false });
    expect((await call('GET', '/api/settings/notify')).body).toMatchObject({ enabled: false });
  });

  it('a notify body without a boolean answers 400 NOTIFY_INVALID', async () => {
    const { call } = demoWorld();
    expect(await call('PUT', '/api/settings/notify', { enabled: 'yes' })).toEqual({ status: 400, body: { error: 'NOTIFY_INVALID' } });
  });

  it('AI settings start in Spanish with the summary on', async () => {
    const { call } = demoWorld();
    const body = (await call('GET', '/api/settings/ai')).body as { language: string; summary: boolean; latest: { text: string } };
    expect(body).toMatchObject({ language: 'es', summary: true });
    expect(body.latest.text).toContain('Noche');
  });

  it('changing the AI language or summary is saved and the summary text follows the language', async () => {
    const { call } = demoWorld();
    const saved = await call('PUT', '/api/settings/ai', { language: 'en' });
    expect(saved.body).toMatchObject({ language: 'en', summary: true });
    await call('PUT', '/api/settings/ai', { summary: false });
    const body = (await call('GET', '/api/settings/ai')).body as { language: string; summary: boolean; latest: { text: string } };
    expect(body).toMatchObject({ language: 'en', summary: false });
    expect(body.latest.text).toContain('Quiet');
  });

  it('a bad AI language answers 400 AI_SETTINGS_INVALID', async () => {
    const { call } = demoWorld();
    expect(await call('PUT', '/api/settings/ai', { language: 'fr' })).toEqual({ status: 400, body: { error: 'AI_SETTINGS_INVALID' } });
  });
});
