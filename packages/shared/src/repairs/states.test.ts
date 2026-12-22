import { describe, expect, it } from 'vitest';
import {
  ACTIVE_REPAIR_STATES,
  REPAIR_HISTORY_DAYS,
  REPAIR_WATCH_DAYS,
  RepairFailReason,
  RepairState,
  RepairView,
  canMove,
} from './states.ts';

const ALLOWED: [RepairState, RepairState][] = [
  ['to-repair', 'in-progress'],
  ['in-progress', 'waiting'],
  ['in-progress', 'watching'],
  ['waiting', 'in-progress'],
  ['waiting', 'watching'],
  ['waiting', 'failed'],
  ['watching', 'repaired'],
  ['watching', 'failed'],
];

describe('repair states', () => {
  it('canMove is true only for the eight allowed pairs', () => {
    const found: string[] = [];
    for (const from of RepairState.options) {
      for (const to of RepairState.options) {
        if (canMove(from, to)) found.push(`${from}>${to}`);
      }
    }
    expect(RepairState.options).toHaveLength(6);
    expect(found.sort()).toEqual(ALLOWED.map(([f, t]) => `${f}>${t}`).sort());
  });

  it('a repaired repair never moves and a failed one is never reopened', () => {
    expect(canMove('repaired', 'failed')).toBe(false);
    expect(canMove('failed', 'in-progress')).toBe(false);
    expect(canMove('watching', 'watching')).toBe(false);
  });

  it('the active states are the four that block another repair', () => {
    expect([...ACTIVE_REPAIR_STATES]).toEqual(['to-repair', 'in-progress', 'waiting', 'watching']);
  });

  it('keeps the watch and history windows', () => {
    expect(REPAIR_WATCH_DAYS).toBe(7);
    expect(REPAIR_HISTORY_DAYS).toBe(365);
    expect(RepairFailReason.options).toContain('came-back');
  });

  it('parses a repair view', () => {
    const view = {
      id: crypto.randomUUID(),
      problemId: crypto.randomUUID(),
      problemTitle: 'Boom',
      app: null,
      state: 'watching',
      origin: 'panel',
      createdAt: '2026-12-21T10:00:00.000Z',
      appliedAt: null,
      closedAt: null,
      summary: null,
      failReason: null,
      lastNote: null,
    };
    expect(RepairView.safeParse(view).success).toBe(true);
    expect(RepairView.safeParse({ ...view, state: 'done' }).success).toBe(false);
  });
});
