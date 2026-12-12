import { describe, expect, it, vi } from 'vitest';
import * as dbModule from '@vigia/db';
import type { Db } from '@vigia/db';
import type { AlertInput } from '@vigia/shared';
import { raiseAlerts } from './raise-alerts.ts';

vi.mock('@vigia/db', async (importOriginal) => ({
  ...(await importOriginal<typeof dbModule>()),
  raiseAlert: vi.fn(),
}));

const input = (rule: AlertInput['rule']): AlertInput => ({ rule, subject: null, app: null, vars: {}, url: '/' });
const now = new Date('2026-12-12T10:00:00Z');

describe('raiseAlerts', () => {
  it('raises every notice in order', async () => {
    vi.mocked(dbModule.raiseAlert).mockReset().mockResolvedValue('queued');
    const log = { error: vi.fn() };
    await raiseAlerts({} as Db, 's1', [input('disk-high'), input('power-loss')], now, log);
    expect(vi.mocked(dbModule.raiseAlert).mock.calls.map((c) => c[2].rule)).toEqual(['disk-high', 'power-loss']);
    expect(log.error).not.toHaveBeenCalled();
  });

  it('logs a failure, keeps going and never throws', async () => {
    vi.mocked(dbModule.raiseAlert).mockReset().mockRejectedValueOnce(new Error('boom')).mockResolvedValue('queued');
    const log = { error: vi.fn() };
    await expect(raiseAlerts({} as Db, 's1', [input('disk-high'), input('power-loss')], now, log)).resolves.toBeUndefined();
    expect(dbModule.raiseAlert).toHaveBeenCalledTimes(2);
    expect(log.error).toHaveBeenCalledOnce();
    expect(log.error.mock.calls[0]?.[1]).toContain('disk-high');
  });
});
