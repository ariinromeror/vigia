import { AuditEvent } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { i18n } from '../i18n/index.ts';
import { auditPhrase } from './audit-phrase.ts';
import { auditEntry } from './audit-fixture.ts';

describe('auditPhrase', () => {
  it('every event has a phrase in es and en', () => {
    for (const lng of ['es', 'en']) {
      const t = i18n.getFixedT(lng);
      for (const event of AuditEvent.options) {
        const entry = auditEntry({
          event,
          target: 'web',
          detail: {
            action: 'restart',
            rule: 'temp-high',
            from: 'on',
            to: 'off',
            title: 'X',
            label: 'L',
          },
        });
        const text = auditPhrase(entry, t);
        expect(text, `${lng} ${event}`).not.toBe('');
        expect(text, `${lng} ${event}`).not.toMatch(/^audit\./);
        expect(text, `${lng} ${event}`).not.toMatch(/\{\{/);
      }
    }
  });

  it('restart done reads like the mockup', () => {
    const entry = auditEntry({
      event: 'action.done',
      target: 'web',
      detail: { action: 'restart' },
    });
    expect(auditPhrase(entry, i18n.getFixedT('es'))).toBe('Reinició la app web, con código');
  });

  it('rule change says old and new value', () => {
    const entry = auditEntry({
      event: 'rules.changed',
      detail: { rule: 'temp-high.celsius', from: 85, to: 80 },
    });
    expect(auditPhrase(entry, i18n.getFixedT('es'))).toBe(
      'Cambió la regla «Temperatura alta»: de 85 a 80',
    );
  });

  it('a sign-in with the key says face or fingerprint, in both languages', () => {
    const entry = auditEntry({ event: 'login.ok', detail: { method: 'passkey' } });
    expect(auditPhrase(entry, i18n.getFixedT('es'))).toBe('Entró en el panel con cara o huella');
    expect(auditPhrase(entry, i18n.getFixedT('en'))).toBe('Signed in with face or fingerprint');
    expect(auditPhrase(auditEntry({ event: 'login.ok', detail: {} }), i18n.getFixedT('es'))).toBe('Entró en el panel');
  });

  it('adding and removing a key name it', () => {
    const es = i18n.getFixedT('es');
    const en = i18n.getFixedT('en');
    const added = auditEntry({ event: 'passkey.added', detail: { label: 'iPhone' } });
    const removed = auditEntry({ event: 'passkey.removed', detail: { label: 'iPhone' } });
    expect(auditPhrase(added, es)).toBe('Añadió «iPhone» para entrar con cara o huella');
    expect(auditPhrase(removed, es)).toBe('Quitó «iPhone» de la entrada con cara o huella');
    expect(auditPhrase(added, en)).toBe('Added “iPhone” for face or fingerprint sign-in');
    expect(auditPhrase(removed, en)).toBe('Removed “iPhone” from face or fingerprint sign-in');
  });

  it('closing the other sessions says how many', () => {
    const entry = auditEntry({ event: 'sessions.closed', detail: { count: 2 } });
    expect(auditPhrase(entry, i18n.getFixedT('es'))).toBe('Cerró las demás sesiones (2)');
    expect(auditPhrase(entry, i18n.getFixedT('en'))).toBe('Closed the other sessions (2)');
  });

  it('rule switch says on or off', () => {
    const entry = auditEntry({
      event: 'rules.changed',
      detail: { rule: 'action-done', from: 'on', to: 'off' },
    });
    expect(auditPhrase(entry, i18n.getFixedT('es'))).toBe('Desactivó la regla «Acción hecha»');
  });

  it('automatic maintenance end names the server', () => {
    const entry = auditEntry({
      event: 'maintenance.ended',
      actor: 'vigia',
      device: null,
      detail: { reason: 'auto', scope: 'all' },
    });
    expect(auditPhrase(entry, i18n.getFixedT('es'))).toBe(
      'Terminó el mantenimiento de todo el servidor (fin automático)',
    );
  });

  it('a wrong or repeated code in a security step names the security change', () => {
    const es = i18n.getFixedT('es');
    const en = i18n.getFixedT('en');
    const wrong = auditEntry({ event: 'action.code-rejected', detail: { scope: 'security', reason: 'invalid' } });
    const used = auditEntry({ event: 'action.code-rejected', detail: { scope: 'security', reason: 'used' } });
    expect(auditPhrase(wrong, es)).toBe('El código de 6 cifras no era el correcto al cambiar la seguridad');
    expect(auditPhrase(used, es)).toBe('El código ya se había usado al cambiar la seguridad');
    expect(auditPhrase(wrong, en)).toBe('The 6-digit code was wrong when changing security');
    expect(auditPhrase(used, en)).toBe('The code had already been used when changing security');
  });

  it('the repair events name the state change and the app', () => {
    const es = i18n.getFixedT('es');
    const en = i18n.getFixedT('en');
    const move = auditEntry({ event: 'repair.state', detail: { from: 'watching', to: 'repaired' } });
    expect(auditPhrase(move, es)).toBe('La reparación pasó de vigilando a reparada');
    expect(auditPhrase(move, en)).toBe('The repair went from watching to repaired');
    const done = auditEntry({ event: 'repair.done', detail: { app: 'web' } });
    expect(auditPhrase(done, es)).toBe('Se hizo la reparación de web');
    expect(auditPhrase(done, en)).toBe('The repair of web was done');
    const key = auditEntry({ event: 'repairer.key-revoked' });
    expect(auditPhrase(key, es)).toBe('Anuló la llave del Reparador');
    expect(auditPhrase(key, en)).toBe('Revoked the Repairer key');
  });
});
