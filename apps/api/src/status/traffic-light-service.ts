import { computeTrafficLight, EventKind } from '@vigia/shared';
import type { AppInfo, RuleInput, TrafficLight } from '@vigia/shared';
import { activeMaintenance, getSetting, problems, problemScopeWhere } from '@vigia/db';
import type { Db } from '@vigia/db';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { LatestStore } from '../ingest/latest-store.ts';
import { queryChecksState, queryOpenOutageStart } from './checks-state.ts';
import type { CheckState } from './checks-state.ts';

export interface TrafficLightDeps {
  db: Db;
  serverId: string;
  latest: LatestStore;
  clock: () => number;
}

export interface TrafficLightService {
  compute: () => Promise<TrafficLight>;
}

const Expiry = z.object({ certDaysLeft: z.number().nullable(), domainDaysLeft: z.number().nullable() });

/** Days left of certificate and domain as the worker saved them; unreadable means unknown. */
async function queryExpiry(db: Db, serverId: string): Promise<RuleInput['expiry']> {
  const parsed = Expiry.safeParse(await getSetting(db, serverId, 'expiry'));
  return parsed.success ? parsed.data : { certDaysLeft: null, domainDaysLeft: null };
}

const PROBLEM_LIMIT = 500;

/** Every open real problem, newest first. */
async function queryOpenProblems(db: Db, serverId: string, nowMs: number): Promise<RuleInput['problems']> {
  const rows = await db
    .select()
    .from(problems)
    .where(
      and(
        eq(problems.serverId, serverId),
        eq(problems.status, 'open'),
        problemScopeWhere('real'),
      ),
    )
    .orderBy(desc(problems.lastSeen))
    .limit(PROBLEM_LIMIT);
  return rows.flatMap((r) => {
    const kind = EventKind.safeParse(r.kind);
    if (!kind.success) return [];
    return [
      {
        kind: kind.data,
        subject: r.apps[0] ?? r.subject ?? r.title,
        ageS: (nowMs - r.lastSeen.getTime()) / 1000,
        lastSeen: r.lastSeen.toISOString(),
      },
    ];
  });
}

/** A test app's web check never changes the light. */
function withoutTestApps(checks: CheckState[], apps: AppInfo[]): CheckState[] {
  const tests = new Set(apps.filter((a) => a.card.kind === 'test').map((a) => a.name));
  return checks.filter((c) => c.appName === null || !tests.has(c.appName));
}

/** Gathers host, apps, checks and outages and asks the shared rules for the light. */
export function createTrafficLightService({ db, serverId, latest, clock }: TrafficLightDeps): TrafficLightService {
  return {
    async compute() {
      const host = latest.getHost();
      const [checks, internetDownSince, openProblems, windows, expiry] = await Promise.all([
        queryChecksState(db, serverId),
        queryOpenOutageStart(db, serverId),
        queryOpenProblems(db, serverId, clock()),
        activeMaintenance(db, serverId, new Date(clock())),
        queryExpiry(db, serverId),
      ]);
      const apps = latest.getApps()?.snapshot.apps ?? [];
      return computeTrafficLight({
        host: host?.status ?? null,
        hostAgeS: host ? (clock() - host.receivedAt.getTime()) / 1000 : null,
        apps,
        checks: withoutTestApps(checks, apps),
        internetDownSince,
        problems: openProblems,
        maintenance: windows.map((w) => ({ scope: w.scope, endsAt: w.endsAt })),
        expiry,
      });
    },
  };
}
