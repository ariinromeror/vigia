import type { NoiseRuleView } from '@vigia/shared';
import type { DemoLang } from './lang.ts';
import { DEMO_TEXTS } from './texts.ts';
import { hoursAgo } from './time.ts';

export const DEMO_ACTIVE_RULE_ID = '00000000-0000-4000-8000-0000000000a1';
export const DEMO_PENDING_RULE_ID = '00000000-0000-4000-8000-0000000000a2';

/** One active rule that has muted a lot, and one waiting for the owner's code. Invented names only. */
export function demoNoiseRules(now: number, lang: DemoLang = 'es'): NoiseRuleView[] {
  const texts = DEMO_TEXTS[lang];
  const base = { source: 'container', proposedBy: 'claude', createdAt: hoursAgo(now, 72) } as const;
  return [
    { ...base, id: DEMO_ACTIVE_RULE_ID, subject: 'blog', pattern: 'WARN thumbnail * missing*', reason: texts.muteReason,
      status: 'active', approvedAt: hoursAgo(now, 48), mutedCount: 333, lastMutedAt: hoursAgo(now, 3), problems: 1 },
    { ...base, id: DEMO_PENDING_RULE_ID, subject: 'tienda-demo', pattern: 'WARN cache miss for *',
      reason: texts.proposedRuleReason, status: 'proposed', approvedAt: null, mutedCount: 0,
      lastMutedAt: null, problems: 0 },
  ];
}
