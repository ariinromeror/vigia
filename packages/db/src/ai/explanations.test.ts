import { afterEach, describe, expect, it } from 'vitest';
import { closeCurrent, setup } from '../alerts/test-fixture.ts';
import { getExplanation, saveExplanation } from './explanations.ts';

afterEach(closeCurrent);
const base = {
  fingerprint: 'fp1',
  lang: 'es',
  simple: 'Se cayó la web',
  technical: 'ECONNREFUSED 5432',
  confidence: 'high',
  provider: 'groq',
  model: 'm1',
};
const now = new Date('2026-12-13T10:00:00Z');

describe('problem explanations', () => {
  it('reads undefined when nothing is saved', async () => {
    const { d, serverId } = await setup();
    expect(await getExplanation(d, serverId, 'fp1', 'es')).toBeUndefined();
  });

  it('is unique per fingerprint and language', async () => {
    const { d, serverId } = await setup();
    await saveExplanation(d, serverId, base, now);
    await saveExplanation(d, serverId, { ...base, simple: 'Nuevo' }, now);
    await saveExplanation(d, serverId, { ...base, lang: 'en', simple: 'Web is down' }, now);
    expect((await getExplanation(d, serverId, 'fp1', 'es'))?.simple).toBe('Nuevo');
    expect((await getExplanation(d, serverId, 'fp1', 'en'))?.simple).toBe('Web is down');
  });

  it('does not mix fingerprints', async () => {
    const { d, serverId } = await setup();
    await saveExplanation(d, serverId, base, now);
    expect(await getExplanation(d, serverId, 'other', 'es')).toBeUndefined();
  });
});
