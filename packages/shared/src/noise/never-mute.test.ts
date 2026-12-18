import { describe, expect, it } from 'vitest';
import { canBeMuted, NEVER_MUTE_KINDS } from './never-mute.ts';
import type { MatchableEvent } from './never-mute.ts';

const event = (over: Partial<MatchableEvent> = {}): MatchableEvent => ({
  source: 'container',
  kind: 'app-error',
  app: 'shop',
  unit: null,
  message: 'boom',
  ...over,
});

const journal = (unit: string): MatchableEvent =>
  event({ source: 'journal', kind: 'system-error', app: null, unit, message: 'boom' });

describe('canBeMuted', () => {
  it.each(NEVER_MUTE_KINDS)('never mutes the kind %s', (kind) => {
    expect(canBeMuted(event({ kind }))).toBe(false);
  });

  it.each(['sshd', 'sshd-session', 'sudo', 'su', 'login', 'smartd'])(
    'never mutes the journal unit %s',
    (unit) => {
      expect(canBeMuted(journal(unit))).toBe(false);
    },
  );

  it.each([
    ['vigia-backup-run-d71d', false],
    ['vigia-backup-1', false],
    ['vigia-backup', false],
    ['vigia-backupx', true],
  ])('app %s can be muted: %s', (app, expected) => {
    expect(canBeMuted(event({ app }))).toBe(expected);
  });

  it.each([
    'Failed to start vigia-backup.service',
    'FATAL ERROR: JavaScript heap out of memory',
    'CPU0: Core temperature above threshold',
    'thermal zone tripped',
    'CPU clock THROTTLED',
  ])('never mutes the text "%s"', (message) => {
    expect(canBeMuted(event({ message }))).toBe(false);
  });

  it('can mute an app error of a real app', () => {
    expect(canBeMuted(event())).toBe(true);
  });

  it('can mute a system error of an ordinary unit', () => {
    const e = { ...journal('networkctl'), message: 'Interface "veth1" not found.' };
    expect(canBeMuted(e)).toBe(true);
  });
});
