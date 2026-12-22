import { describe, expect, it } from 'vitest';
import { demoApps } from './apps.ts';
import { demoProblemDetail, demoProblems } from './problems.ts';
import { demoProposals, demoRepairHistory, demoScoreboard, demoToRepair } from './repairs.ts';
import { demoVisit } from './visit.ts';

const NOW = Date.UTC(2026, 11, 14, 10, 7, 13);
const MINUTE = 60_000;
const WEEK = 7 * 86_400_000;

const problem = (id: string) => {
  const found = demoProblemDetail(id, NOW);
  if (!found) throw new Error(`TEST_PROBLEM_MISSING: ${id}`);
  return found;
};
const at = (iso: string | null | undefined) => Date.parse(iso ?? '');
const history = demoRepairHistory(NOW);
const repaired = history.filter((r) => r.state === 'repaired');
const watched = history.filter((r) => r.state === 'watching');
const cameBack = history.filter((r) => r.failReason === 'came-back');

describe('the story of the Reparador adds up', () => {
  it('the history has one of each', () => {
    expect([repaired.length, watched.length, cameBack.length]).toEqual([1, 1, 1]);
  });

  it('the scoreboard says what the lists show', () => {
    const [done] = repaired;
    expect(demoScoreboard().repaired).toBe(repaired.length);
    expect(demoScoreboard().found).toBe(demoProblems(NOW).filter((p) => p.scope === 'real').length);
    expect(demoScoreboard().meanMs).toBe(at(done?.appliedAt) - at(problem(done?.problemId ?? '').firstSeen));
  });

  it('the proposal is about an open problem of an app that can be restarted', () => {
    const [proposal] = demoProposals(NOW);
    expect(problem(proposal?.problemId ?? '').status).toBe('open');
    expect(demoApps(NOW).apps.find((a) => a.name === proposal?.app)?.manageable).toBe(true);
  });

  it('what is left to repair is still open', () => {
    for (const item of demoToRepair(NOW)) expect(problem(item.problemId).status, item.problemTitle).toBe('open');
  });

  it('a repaired or watched problem was not seen after its repair', () => {
    for (const item of [...repaired, ...watched])
      expect(at(problem(item.problemId).lastSeen) - at(item.appliedAt), item.problemTitle).toBeLessThanOrEqual(2 * MINUTE);
  });

  it('one that came back was seen after its repair, within 7 days', () => {
    for (const item of cameBack) {
      const after = at(problem(item.problemId).lastSeen) - at(item.appliedAt);
      expect(after, item.problemTitle).toBeGreaterThan(0);
      expect(after, item.problemTitle).toBeLessThanOrEqual(WEEK);
    }
  });

  it('a repaired one was closed 7 days or more after the repair', () => {
    for (const item of repaired) expect(at(item.closedAt) - at(item.appliedAt)).toBeGreaterThanOrEqual(WEEK);
  });

  it('the away summary counts what closed in its gap', () => {
    const visit = demoVisit(NOW);
    const inGap = history.filter((r) => at(r.closedAt) >= at(visit.from) && at(r.closedAt) <= at(visit.to));
    expect(visit.repaired).toBe(inGap.filter((r) => r.state === 'repaired').length);
    expect(visit.cameBack).toBe(inGap.filter((r) => r.failReason === 'came-back').length);
  });
});
