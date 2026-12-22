import { describe, expect, it } from 'vitest';
import { VISIT_GAP_MS, VisitRecap, VisitReply } from './visit.ts';

const recap = {
  from: '2026-12-19T01:00:00.000Z',
  to: '2026-12-19T09:00:00.000Z',
  downs: 0,
  outages: 1,
  problems: 2,
  backupsOk: 1,
  backupsLocal: 0,
  backupsFailed: 0,
  repaired: 1,
  cameBack: 0,
};

describe('visit contract', () => {
  it('a visit ends after one hour without activity', () => {
    expect(VISIT_GAP_MS).toBe(3_600_000);
  });

  it('accepts a recap and an empty reply', () => {
    expect(VisitRecap.parse(recap)).toEqual(recap);
    expect(VisitReply.parse({ recap: null })).toEqual({ recap: null });
  });

  it('rejects negative counts', () => {
    expect(VisitRecap.safeParse({ ...recap, downs: -1 }).success).toBe(false);
  });

  it('rejects a recap with no repair counts', () => {
    const old: Partial<typeof recap> = { ...recap };
    delete old.repaired;
    delete old.cameBack;
    expect(VisitRecap.safeParse(old).success).toBe(false);
  });

  it('rejects counts that are not whole numbers', () => {
    expect(VisitRecap.safeParse({ ...recap, problems: 1.5 }).success).toBe(false);
  });
});
