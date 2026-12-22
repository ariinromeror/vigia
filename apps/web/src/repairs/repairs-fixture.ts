import type { ProposalView, RepairView } from '@vigia/shared';

const HOUR = 3_600_000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const later = (ms: number) => new Date(Date.now() + ms).toISOString();

export const PROPOSAL_ID = '11111111-1111-4111-8111-111111111111';
const PROBLEM_ID = '22222222-2222-4222-8222-222222222222';

export function proposal(over: Partial<ProposalView> = {}): ProposalView {
  return {
    id: PROPOSAL_ID,
    repairId: '33333333-3333-4333-8333-333333333333',
    problemId: PROBLEM_ID,
    problemTitle: 'Memoria alta en nube',
    kind: 'restart',
    app: 'nube',
    reason: 'La memoria lleva 3 horas por encima del 90 %.',
    status: 'waiting',
    createdAt: ago(HOUR),
    expiresAt: later(23 * HOUR + 1000),
    preview: null,
    resultReason: null,
    ...over,
  };
}

let n = 0;
export function repair(over: Partial<RepairView> = {}): RepairView {
  n += 1;
  return {
    id: `44444444-4444-4444-8444-${String(n).padStart(12, '0')}`,
    problemId: PROBLEM_ID,
    problemTitle: 'Disco al 82 %',
    app: null,
    state: 'repaired',
    origin: 'repairer',
    createdAt: ago(10 * 24 * HOUR),
    appliedAt: ago(9 * 24 * HOUR),
    closedAt: ago(2 * 24 * HOUR),
    summary: 'Espacio liberado',
    failReason: null,
    lastNote: null,
    ...over,
  };
}

export const SCORE = { found: 7, repaired: 4, meanMs: 130 * 60_000 };
export const NO_SCORE = { found: 0, repaired: 0, meanMs: null };
