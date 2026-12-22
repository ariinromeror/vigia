import type { ProposalView, RepairView, Scoreboard } from '@vigia/shared';
import type { DemoLang } from './lang.ts';
import { DEMO_PROBLEM_IDS, DEMO_REPAIRED_HOURS_AGO } from './problems.ts';
import { DEMO_TEXTS } from './texts.ts';
import { HOUR_MS, isoAt } from './time.ts';

const [MEMORY_ID, OOM_ID, , MAIL_ID, SHOP_ID, , , , POOL_ID] = DEMO_PROBLEM_IDS;
const id = (n: number) => `5a1e0c52-3d4b-4f60-9a71-b2c3d4e5f6${String(n).padStart(2, '0')}`;

/** The scoreboard of the demo: 6 real problems found, 1 repaired, in 2 h 10 min. */
export const demoScoreboard = (): Scoreboard => ({ found: 6, repaired: 1, meanMs: 130 * 60_000 });

/** One proposal: restart the blog. Approving it in the demo answers well and saves nothing. */
export function demoProposals(now: number, lang: DemoLang = 'es'): ProposalView[] {
  const texts = DEMO_TEXTS[lang];
  return [
    {
      id: id(1),
      repairId: id(11),
      problemId: MAIL_ID,
      problemTitle: texts.problemTitle[MAIL_ID] ?? '',
      kind: 'restart',
      app: 'blog',
      reason: texts.proposalReason,
      status: 'waiting',
      createdAt: isoAt(now - HOUR_MS),
      expiresAt: isoAt(now + 23 * HOUR_MS),
      preview: null,
      resultReason: null,
    },
  ];
}

/** Repair number `n`; number 1 is the one of the waiting proposal (its `repairId`). */
const repair = (n: number, over: Partial<RepairView>): RepairView => ({
  id: id(10 + n),
  problemId: MAIL_ID,
  problemTitle: '',
  app: null,
  state: 'repaired',
  origin: 'repairer',
  createdAt: isoAt(0),
  appliedAt: null,
  closedAt: null,
  summary: null,
  failReason: null,
  lastNote: null,
  ...over,
});

/** The repair behind the proposal, as the problem's own page sees it. */
export function demoWaitingRepair(now: number, lang: DemoLang = 'es'): RepairView {
  return repair(1, {
    problemId: MAIL_ID,
    problemTitle: DEMO_TEXTS[lang].problemTitle[MAIL_ID] ?? '',
    app: 'blog',
    state: 'waiting',
    createdAt: isoAt(now - HOUR_MS),
  });
}

/** One left to repair, in the "Para reparar" part. */
export function demoToRepair(now: number, lang: DemoLang = 'es'): RepairView[] {
  return [
    repair(2, {
      problemId: SHOP_ID,
      problemTitle: DEMO_TEXTS[lang].problemTitle[SHOP_ID] ?? '',
      app: 'tienda-demo',
      state: 'to-repair',
      createdAt: isoAt(now - 2 * HOUR_MS),
    }),
  ];
}

/** Three in the history: one where the problem came back, one still watched and one repaired. */
export function demoRepairHistory(now: number, lang: DemoLang = 'es'): RepairView[] {
  const texts = DEMO_TEXTS[lang];
  const poolApplied = now - DEMO_REPAIRED_HOURS_AGO * HOUR_MS;
  return [
    repair(3, {
      problemId: MEMORY_ID,
      problemTitle: texts.problemTitle[MEMORY_ID] ?? '',
      app: 'nube',
      state: 'failed',
      failReason: 'came-back',
      createdAt: isoAt(now - 151 * HOUR_MS),
      appliedAt: isoAt(now - 150 * HOUR_MS),
      closedAt: isoAt(now - HOUR_MS),
      summary: texts.restartSummary('nube'),
    }),
    repair(4, {
      problemId: OOM_ID,
      problemTitle: texts.problemTitle[OOM_ID] ?? '',
      app: 'sample-app',
      state: 'watching',
      createdAt: isoAt(now - 2.75 * HOUR_MS),
      appliedAt: isoAt(now - 2.5 * HOUR_MS),
      summary: texts.restartSummary('sample-app'),
    }),
    repair(5, {
      problemId: POOL_ID,
      problemTitle: texts.problemTitle[POOL_ID] ?? '',
      app: 'blog',
      createdAt: isoAt(poolApplied - HOUR_MS),
      appliedAt: isoAt(poolApplied),
      closedAt: isoAt(now - 3 * HOUR_MS),
      summary: texts.restartSummary('blog'),
    }),
  ];
}
