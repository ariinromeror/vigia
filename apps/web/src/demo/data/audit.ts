import { AUDIT_KIND_OF, type AuditEntry } from '@vigia/shared';
import type { DemoLang } from './lang.ts';
import { DEMO_PROBLEM_IDS } from './problem-ids.ts';
import { DEMO_TEXTS } from './texts.ts';
import { hoursAgo } from './time.ts';

/** The log has more lines than the first page shows; the screen says "1–10 de 46". */
export const DEMO_AUDIT_TOTAL = 46;

const line = (now: number, id: string, hours: number, patch: Partial<AuditEntry>): AuditEntry => {
  const event = patch.event ?? 'login.ok';
  return {
    id,
    at: hoursAgo(now, hours),
    actor: 'demo',
    event,
    kind: AUDIT_KIND_OF[event],
    target: null,
    detail: {},
    device: 'iPhone',
    result: 'ok',
    ...patch,
  };
};

/** Six lines of the last two days, newest first. */
export function demoAudit(now: number, lang: DemoLang = 'es'): AuditEntry[] {
  const killed = DEMO_TEXTS[lang].problemTitle[DEMO_PROBLEM_IDS[1]] ?? '';
  return [
    line(now, '1', 0.5, {}),
    line(now, '2', 1.2, { event: 'login.failed', result: 'rejected' }),
    line(now, '3', 2.5, {
      event: 'problem.status',
      detail: { title: killed, to: 'resolved' },
    }),
    line(now, '4', 6, {
      event: 'maintenance.ended',
      actor: 'vigia',
      device: null,
      detail: { reason: 'auto', scope: 'all' },
    }),
    line(now, '5', 7, { event: 'action.done', target: 'blog', detail: { action: 'restart' } }),
    line(now, '6', 30, {
      event: 'rules.changed',
      detail: { rule: 'temp-high.celsius', from: 85, to: 80 },
    }),
  ];
}
