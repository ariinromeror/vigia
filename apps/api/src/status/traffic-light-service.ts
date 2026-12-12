import { computeTrafficLight, EventKind } from '@vigia/shared';
import type { RuleInput, TrafficLight } from '@vigia/shared';
import { activeMaintenance, getSetting, problems } from '@vigia/db';
import type { Db } from '@vigia/db';
import { and, desc, eq, gte } from 'drizzle-orm';
import { z } from 'zod';
import type { LatestStore } from '../ingest/latest-store.ts';
import { queryChecksState, queryOpenOutageStart } from './checks-state.ts';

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

const PROBLEM_WINDOW_MS = 24 * 3600_000;
const PROBLEM_LIMIT = 50;

/** Open problems seen in the last 24 h, newest first. */
async function queryOpenProblems(db: Db, serverId: string, nowMs: number): Promise<RuleInput['problems']> {
  const rows = await db
    .select()
    .from(problems)
    .where(
      and(
        eq(problems.serverId, serverId),
        eq(problems.status, 'open'),
        gte(problems.lastSeen, new Date(nowMs - PROBLEM_WINDOW_MS)),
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
      return computeTrafficLight({
        host: host?.status ?? null,
        hostAgeS: host ? (clock() - host.receivedAt.getTime()) / 1000 : null,
        apps: latest.getApps()?.snapshot.apps ?? [],
        checks,
        internetDownSince,
        problems: openProblems,
        maintenance: windows.map((w) => ({ scope: w.scope, endsAt: w.endsAt })),
        expiry,
      });
    },
  };
}
