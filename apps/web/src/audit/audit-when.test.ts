import { describe, expect, it } from 'vitest';
import { i18n } from '../i18n/index.ts';
import { auditWhen } from './audit-when.ts';

const NOW = new Date(2026, 10, 30, 12, 0);
const iso = (day: number, hour: number, minute: number) =>
  new Date(2026, 10, day, hour, minute).toISOString();

describe('auditWhen', () => {
  it('says today, yesterday or the day', () => {
    const t = i18n.getFixedT('es');
    expect(auditWhen(iso(30, 8, 5), NOW, 'es', t)).toBe('hoy 08:05');
    expect(auditWhen(iso(29, 18, 12), NOW, 'es', t)).toBe('ayer 18:12');
    expect(auditWhen(iso(27, 20, 15), NOW, 'es', t)).toBe('27 nov 20:15');
  });

  it('speaks english too', () => {
    expect(auditWhen(iso(29, 18, 12), NOW, 'en', i18n.getFixedT('en'))).toBe('yesterday 18:12');
  });
});
