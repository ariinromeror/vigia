import type { ProposalView, RepairView, Scoreboard } from '@vigia/shared';
import { DEMO_PROBLEM_IDS } from './problems.ts';
import { DAY_MS, HOUR_MS, isoAt } from './time.ts';

const [MEMORY_ID, OOM_ID, , MAIL_ID, SHOP_ID, , , MUTED_ID] = DEMO_PROBLEM_IDS;
const id = (n: number) => `5a1e0c52-3d4b-4f60-9a71-b2c3d4e5f6${String(n).padStart(2, '0')}`;

/** The scoreboard of the demo: 4 found, 3 repaired, 2 h 10 min on average. */
export const demoScoreboard = (): Scoreboard => ({ found: 4, repaired: 3, meanMs: 130 * 60_000 });

/** One proposal: restart the test app. Approving it in the demo answers well and saves nothing. */
export function demoProposals(now: number): ProposalView[] {
  return [
    {
      id: id(1),
      repairId: id(11),
      problemId: OOM_ID,
      problemTitle: 'El sistema cerró sample-app por falta de memoria',
      kind: 'restart',
      app: 'sample-app',
      reason:
        'sample-app se quedó sin memoria hace 3 horas y el sistema la cerró. Reiniciarla la deja como nueva y no borra nada. Si vuelve a pasar, conviene mirar cuánta memoria pide al arrancar.',
      status: 'waiting',
      createdAt: isoAt(now - HOUR_MS),
      expiresAt: isoAt(now + 23 * HOUR_MS),
      preview: null,
      resultReason: null,
    },
  ];
}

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

/** One left to repair, in the "Para reparar" part. */
export function demoToRepair(now: number): RepairView[] {
  return [
    repair(2, {
      problemId: MAIL_ID,
      problemTitle: 'El blog no consigue enviar correos',
      app: 'blog',
      state: 'to-repair',
      createdAt: isoAt(now - 2 * HOUR_MS),
    }),
  ];
}

/** Three in the history: one repaired, one still watched and one where the problem came back. */
export function demoRepairHistory(now: number): RepairView[] {
  return [
    repair(3, {
      problemId: SHOP_ID,
      problemTitle: 'La base de datos de tienda-demo responde lenta',
      app: 'tienda-demo',
      createdAt: isoAt(now - 9 * DAY_MS),
      appliedAt: isoAt(now - 8 * DAY_MS),
      closedAt: isoAt(now - 3 * HOUR_MS),
      summary: 'Reinicio de tienda-demo',
    }),
    repair(4, {
      problemId: MEMORY_ID,
      problemTitle: 'Memoria alta en nube',
      app: 'nube',
      state: 'watching',
      createdAt: isoAt(now - 3 * DAY_MS),
      appliedAt: isoAt(now - 2 * DAY_MS),
      summary: 'Reinicio de nube',
    }),
    repair(5, {
      problemId: MUTED_ID,
      problemTitle: 'Faltan miniaturas en el blog',
      app: 'blog',
      state: 'failed',
      failReason: 'came-back',
      createdAt: isoAt(now - 12 * DAY_MS),
      appliedAt: isoAt(now - 11 * DAY_MS),
      closedAt: isoAt(now - 5 * DAY_MS),
      summary: 'Reinicio de blog',
    }),
  ];
}
