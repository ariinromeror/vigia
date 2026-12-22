import type { NoiseRuleView, ProblemDetail } from '@vigia/shared';
import type { DemoLang } from '../data/lang.ts';
import { DEMO_ACTIVE_RULE_ID, DEMO_PENDING_RULE_ID } from '../data/noise-rules.ts';
import { DEMO_TEXTS } from '../data/texts.ts';

/** A problem of the demo state (kept in Spanish) as the page's language shows it. */
export function localizeProblem(problem: ProblemDetail, lang: DemoLang): ProblemDetail {
  const texts = DEMO_TEXTS[lang];
  return {
    ...problem,
    title: texts.problemTitle[problem.id] ?? problem.title,
    mutedReason: problem.mutedReason === null ? null : texts.muteReason,
  };
}

/** The same for a noise rule: only its reason is a text. */
export function localizeRule(rule: NoiseRuleView, lang: DemoLang): NoiseRuleView {
  const reasons: Record<string, string> = {
    [DEMO_ACTIVE_RULE_ID]: DEMO_TEXTS[lang].muteReason,
    [DEMO_PENDING_RULE_ID]: DEMO_TEXTS[lang].proposedRuleReason,
  };
  return { ...rule, reason: reasons[rule.id] ?? rule.reason };
}
