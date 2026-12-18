import { canBeMuted } from '@vigia/shared';
import type { RawEvent } from '@vigia/shared';
import type { EventContext } from './event-context.ts';

/** Why one event stays quiet; loud when all three are off. */
export interface EventQuiet {
  test: boolean;
  startup: boolean;
  muteRuleId: string | null;
}

/** `at` is the event time already clamped. */
export function classifyEvent(event: RawEvent, at: Date, ctx: EventContext): EventQuiet {
  const mutable = canBeMuted(event);
  return {
    test: ctx.isTestApp(event.app),
    startup: mutable && ctx.inStartup(at),
    muteRuleId: mutable ? ctx.muteRuleFor(event) : null,
  };
}

/** The marks a problem carries. */
export interface ProblemFlags {
  isTest: boolean;
  startupOnly: boolean;
  mutedBy: string | null;
}

export interface GroupFlags extends ProblemFlags {
  /** At least one event of the group is not quiet. */
  loud: boolean;
}

const UNMARKED: ProblemFlags = { isTest: false, startupOnly: false, mutedBy: null };

export function groupFlags(events: readonly EventQuiet[]): GroupFlags {
  const loud = events.some((e) => !e.test && !e.startup && e.muteRuleId === null);
  if (loud) return { loud, ...UNMARKED };
  const isTest = events.every((e) => e.test);
  const allMuted = events.every((e) => e.muteRuleId !== null);
  const mutedBy = allMuted ? (events[0]?.muteRuleId ?? null) : null;
  return { loud, isTest, mutedBy, startupOnly: !isTest && mutedBy === null };
}

/** A quiet group never makes a problem louder; a loud one makes it real. */
export function nextFlags(current: ProblemFlags, group: GroupFlags): ProblemFlags {
  if (group.loud) return { ...UNMARKED };
  return {
    isTest: current.isTest,
    startupOnly: current.startupOnly,
    mutedBy: group.mutedBy ?? current.mutedBy,
  };
}

/** True for a real problem: the only kind that counts in the number, the light and the alerts. */
export function isCounted(flags: ProblemFlags): boolean {
  return !flags.isTest && !flags.startupOnly && flags.mutedBy === null;
}
