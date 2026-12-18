import type { RawEvent } from '@vigia/shared';
import { fingerprintOf, titleOf } from './fingerprint.ts';
import type { EventQuiet } from './quiet-flags.ts';

export const MAX_APPS = 20;
const FUTURE_SLACK_MS = 60_000;

export interface TimedEvent {
  event: RawEvent;
  at: Date;
  quiet: EventQuiet;
}

export interface EventGroup {
  fingerprint: string;
  events: TimedEvent[];
  firstAt: Date;
  lastAt: Date;
  title: string;
  subject: string | null;
  sample: string;
  apps: string[];
}

/** An event time more than 60 s ahead of now is a clock error: it counts as now. */
export function clampAt(at: string, now: Date): Date {
  const t = new Date(at);
  return t.getTime() > now.getTime() + FUTURE_SLACK_MS ? now : t;
}

function subjectOf(e: RawEvent): string | null {
  if (e.kind === 'service-failed') return e.unit;
  if (e.kind === 'oom-kill') return e.fields.process ?? null;
  return null;
}

export function unionApps(current: string[], extra: string[]): string[] {
  return [...new Set([...current, ...extra])].slice(0, MAX_APPS);
}

/** Groups events (already de-duplicated by key) by fingerprint, keeping arrival order. */
export function groupByFingerprint(events: TimedEvent[]): EventGroup[] {
  const groups = new Map<string, EventGroup>();
  for (const te of events) {
    const fingerprint = fingerprintOf(te.event);
    const app = te.event.app;
    const g = groups.get(fingerprint);
    if (!g) {
      groups.set(fingerprint, {
        fingerprint,
        events: [te],
        firstAt: te.at,
        lastAt: te.at,
        title: titleOf(te.event),
        subject: subjectOf(te.event),
        sample: te.event.message,
        apps: app ? [app] : [],
      });
      continue;
    }
    g.events.push(te);
    if (te.at < g.firstAt) g.firstAt = te.at;
    if (te.at > g.lastAt) g.lastAt = te.at;
    g.sample = te.event.message;
    if (app) g.apps = unionApps(g.apps, [app]);
  }
  return [...groups.values()];
}
