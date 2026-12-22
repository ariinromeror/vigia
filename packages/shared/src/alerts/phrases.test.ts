import { describe, expect, it } from 'vitest';
import { renderAlert } from './phrases.ts';
import { ALERT_RULE_IDS, RULES } from './rules.ts';
import type { AlertInput } from './push.ts';

const base = (rule: AlertInput['rule'], extra: Partial<AlertInput> = {}): AlertInput => ({
  rule,
  subject: null,
  app: null,
  vars: {},
  url: '/',
  ...extra,
});

describe('renderAlert', () => {
  it('title is the level colour plus Vigia', () => {
    expect(renderAlert(base('power-loss'), RULES['power-loss'], 'es', 0).title).toBe('🔴 Vigía');
    expect(renderAlert(base('disk-high'), RULES['disk-high'], 'es', 0).title).toBe('🟡 Vigía');
    expect(renderAlert(base('ssh-login'), RULES['ssh-login'], 'es', 0).title).toBe('🔵 Vigía');
  });

  it('every rule renders in both languages within 200 characters', () => {
    for (const id of ALERT_RULE_IDS) {
      for (const lang of ['es', 'en'] as const) {
        const p = renderAlert(base(id, { app: 'web', subject: 's' }), RULES[id], lang, 3);
        expect(p.body.length, `${id} ${lang}`).toBeGreaterThan(0);
        expect(p.body.length, `${id} ${lang}`).toBeLessThanOrEqual(200);
      }
    }
  });

  it('repair-back and repair-proposed read well in both languages', () => {
    const back = base('repair-back', { app: 'shop' });
    expect(renderAlert(back, RULES['repair-back'], 'es', 0).body).toBe('El fallo de shop volvió tras repararlo.');
    expect(renderAlert(back, RULES['repair-back'], 'en', 0).body).toBe('The shop failure came back after the repair.');
    const none = base('repair-back');
    expect(renderAlert(none, RULES['repair-back'], 'es', 0).body).toBe('El fallo de una app volvió tras repararlo.');
    expect(renderAlert(none, RULES['repair-back'], 'en', 0).body).toBe('The app failure came back after the repair.');
    const proposed = base('repair-proposed');
    expect(renderAlert(proposed, RULES['repair-proposed'], 'es', 0).body).toBe(
      'Claude propone una reparación. Entra para darle tu sí.',
    );
    expect(renderAlert(proposed, RULES['repair-proposed'], 'en', 0).body).toBe(
      'Claude proposes a repair. Open Vigía to approve it.',
    );
  });

  it('tag is rule and subject, url is kept', () => {
    const p = renderAlert(
      base('app-down', { subject: 'web', app: 'web', url: '/apps/web' }),
      RULES['app-down'],
      'es',
      0,
    );
    expect(p.tag).toBe('app-down:web');
    expect(p.url).toBe('/apps/web');
  });

  it('adds the silenced count', () => {
    const es = renderAlert(base('disk-high', { vars: { pct: 90 } }), RULES['disk-high'], 'es', 2);
    expect(es.body.endsWith(' (y 2 veces más)')).toBe(true);
    const en = renderAlert(base('disk-high', { vars: { pct: 90 } }), RULES['disk-high'], 'en', 2);
    expect(en.body.endsWith(' (and 2 more times)')).toBe(true);
  });

  it('web-slow names the website and the seconds in both languages', () => {
    const input = base('web-slow', { subject: 'Shop', vars: { name: 'Shop', seconds: 3 } });
    expect(renderAlert(input, RULES['web-slow'], 'es', 0).body).toBe(
      'La web Shop tarda más de 3 s en responder.',
    );
    expect(renderAlert(input, RULES['web-slow'], 'en', 0).body).toBe(
      'The website Shop takes more than 3 s to answer.',
    );
  });

  it('new-device names the device and never an address', () => {
    const input = base('new-device', { vars: { device: 'SSH (arin)' } });
    const es = renderAlert(input, RULES['new-device'], 'es', 0).body;
    const en = renderAlert(input, RULES['new-device'], 'en', 0).body;
    expect(es).toBe('Entrada desde un aparato nuevo: SSH (arin).');
    expect(en).toBe('Login from a new device: SSH (arin).');
    expect(`${es} ${en}`).not.toMatch(/\d+\.\d+\.\d+\.\d+/);
  });
});
