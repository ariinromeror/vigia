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
});
