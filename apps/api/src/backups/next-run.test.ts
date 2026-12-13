import { describe, expect, it } from 'vitest';
import { nextBackupAt } from './next-run.ts';

describe('nextBackupAt', () => {
  it('before 04:00 is today at 04:00', () => {
    const next = nextBackupAt(new Date('2026-12-13T02:00:00Z'), 4, 'Europe/Madrid');
    expect(next.toISOString()).toBe('2026-12-13T03:00:00.000Z');
  });

  it('next run after 04:00 is tomorrow', () => {
    const next = nextBackupAt(new Date('2026-12-13T05:00:00Z'), 4, 'Europe/Madrid');
    expect(next.toISOString()).toBe('2026-12-14T03:00:00.000Z');
  });

  it('exactly at 04:00 is tomorrow', () => {
    const next = nextBackupAt(new Date('2026-12-13T03:00:00Z'), 4, 'Europe/Madrid');
    expect(next.toISOString()).toBe('2026-12-14T03:00:00.000Z');
  });

  it('uses the summer offset in July', () => {
    const next = nextBackupAt(new Date('2026-07-01T10:00:00Z'), 4, 'Europe/Madrid');
    expect(next.toISOString()).toBe('2026-07-02T02:00:00.000Z');
  });

  it('works in UTC and defaults the hour to 4', () => {
    const next = nextBackupAt(new Date('2026-12-13T05:00:00Z'), undefined, 'UTC');
    expect(next.toISOString()).toBe('2026-12-14T04:00:00.000Z');
  });
});
