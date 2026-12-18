import { describe, expect, it } from 'vitest';
import type { RawEvent } from '@vigia/shared';
import type { EventContext } from './event-context.ts';
import { classifyEvent, groupFlags, isCounted, nextFlags } from './quiet-flags.ts';
import type { EventQuiet, GroupFlags, ProblemFlags } from './quiet-flags.ts';

const AT = new Date('2026-12-11T10:00:00.000Z');
const event = (over: Partial<RawEvent> = {}): RawEvent => ({
  key: 'a'.repeat(64),
  at: AT.toISOString(),
  source: 'container',
  kind: 'app-error',
  app: 'web',
  unit: null,
  message: 'boom',
  fields: {},
  ...over,
});
const everything: EventContext = {
  isTestApp: () => true,
  inStartup: () => true,
  muteRuleFor: () => 'r1',
};

describe('classifyEvent', () => {
  it('applies test, startup and rule to an ordinary error', () => {
    expect(classifyEvent(event(), AT, everything)).toEqual({
      test: true,
      startup: true,
      muteRuleId: 'r1',
    });
  });

  it('keeps only the test mark on what can never be muted', () => {
    expect(classifyEvent(event({ kind: 'oom-kill' }), AT, everything)).toEqual({
      test: true,
      startup: false,
      muteRuleId: null,
    });
  });

  it('asks for the window with the given time, not the one in the event', () => {
    const later = new Date(AT.getTime() + 60_000);
    const context = { ...everything, inStartup: (at: Date) => at === later };
    expect(classifyEvent(event(), later, context).startup).toBe(true);
  });
});

const loud: EventQuiet = { test: false, startup: false, muteRuleId: null };
const test: EventQuiet = { ...loud, test: true };
const startup: EventQuiet = { ...loud, startup: true };
const muted: EventQuiet = { ...loud, muteRuleId: 'r1' };
const REAL: ProblemFlags = { isTest: false, startupOnly: false, mutedBy: null };
const flags = (over: Partial<GroupFlags> = {}): GroupFlags => ({ loud: false, ...REAL, ...over });

describe('groupFlags', () => {
  it.each<[string, EventQuiet[], GroupFlags]>([
    ['all loud', [loud, loud], flags({ loud: true })],
    ['one loud among quiet ones', [test, startup, loud], flags({ loud: true })],
    ['all test', [test, test], flags({ isTest: true })],
    ['all startup', [startup, startup], flags({ startupOnly: true })],
    ['all muted: the first rule', [muted, { ...muted, muteRuleId: 'r2' }], flags({ mutedBy: 'r1' })],
    ['muted and startup', [muted, startup], flags({ startupOnly: true })],
    ['test and startup', [test, startup], flags({ startupOnly: true })],
    ['test with a rule', [{ ...test, muteRuleId: 'r1' }], flags({ isTest: true, mutedBy: 'r1' })],
  ])('%s', (_name, events, expected) => {
    expect(groupFlags(events)).toEqual(expected);
  });
});

describe('nextFlags', () => {
  const startupOnly: ProblemFlags = { ...REAL, startupOnly: true };
  const isTest: ProblemFlags = { ...REAL, isTest: true };
  const mutedBy: ProblemFlags = { ...REAL, mutedBy: 'r0' };

  it.each<[string, ProblemFlags, GroupFlags, ProblemFlags]>([
    ['a loud group makes a startup problem real', startupOnly, flags({ loud: true }), REAL],
    ['a loud group makes a test problem real', isTest, flags({ loud: true }), REAL],
    ['a loud group makes a muted problem real', mutedBy, flags({ loud: true }), REAL],
    ['real stays real on a startup group', REAL, flags({ startupOnly: true }), REAL],
    ['real stays real on a test group', REAL, flags({ isTest: true }), REAL],
    ['a new rule mutes a real problem', REAL, flags({ mutedBy: 'r1' }), { ...REAL, mutedBy: 'r1' }],
    ['a startup group keeps the rule', mutedBy, flags({ startupOnly: true }), mutedBy],
    ['a startup group keeps a test problem', isTest, flags({ startupOnly: true }), isTest],
  ])('%s', (_name, current, group, expected) => {
    expect(nextFlags(current, group)).toEqual(expected);
  });
});

it('isCounted is true only without any mark', () => {
  expect(isCounted(REAL)).toBe(true);
  for (const mark of [{ isTest: true }, { startupOnly: true }, { mutedBy: 'r1' }])
    expect(isCounted({ ...REAL, ...mark })).toBe(false);
});
