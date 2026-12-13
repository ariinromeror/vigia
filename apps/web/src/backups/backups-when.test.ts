import { describe, expect, it } from 'vitest';
import { NOW, backupRun, localIso } from './backups-fixture.ts';
import { clock, dayWord, daysAgo, isTonight, runMinutes, whenLabel } from './backups-when.ts';

const now = NOW.getTime();

describe('daysAgo', () => {
  it('counts calendar days, not 24 h blocks', () => {
    expect(daysAgo(localIso(11, 30, 4), now)).toBe(0);
    expect(daysAgo(localIso(11, 29, 23, 59), now)).toBe(1);
    expect(daysAgo(localIso(11, 2, 4), now)).toBe(28);
    expect(daysAgo(localIso(12, 1, 4), now)).toBe(-1);
  });
});

describe('dayWord and whenLabel', () => {
  it('says today, yesterday and tomorrow in Spanish', () => {
    expect(dayWord(localIso(11, 30, 4), 'es', now)).toBe('hoy');
    expect(dayWord(localIso(11, 29, 4), 'es', now)).toBe('ayer');
    expect(dayWord(localIso(12, 1, 4), 'es', now)).toBe('mañana');
  });
  it('says today, yesterday and tomorrow in English', () => {
    expect(dayWord(localIso(11, 30, 4), 'en', now)).toBe('today');
    expect(dayWord(localIso(11, 29, 4), 'en', now)).toBe('yesterday');
  });
  it('gives the short date for older days', () => {
    expect(dayWord(localIso(11, 2, 4), 'es', now)).toBe('2 nov');
    expect(dayWord(localIso(11, 2, 4), 'en', now)).toBe('Nov 2');
  });
  it('joins the day and the 24 h time', () => {
    expect(whenLabel(localIso(11, 30, 4), 'es', now)).toBe('hoy, 04:00');
    expect(whenLabel(localIso(11, 29, 4), 'en', now)).toBe('yesterday, 04:00');
    expect(clock(localIso(11, 30, 15), 'es')).toBe('15:00');
  });
});

describe('isTonight', () => {
  it('is true for the 04:00 run within the next day', () => {
    expect(isTonight(localIso(12, 1, 4), now)).toBe(true);
  });
  it('is false for a daytime retry or a run further away', () => {
    expect(isTonight(localIso(11, 30, 15), now)).toBe(false);
    expect(isTonight(localIso(12, 2, 4), now)).toBe(false);
  });
});

describe('runMinutes', () => {
  it('rounds to minutes and never says 0', () => {
    expect(runMinutes(backupRun(0))).toBe(21);
    expect(runMinutes(backupRun(0, { finishedAt: localIso(11, 30, 4, 0) }))).toBe(1);
  });
});
