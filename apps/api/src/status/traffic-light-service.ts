import { computeTrafficLight } from '@vigia/shared';
import type { TrafficLight } from '@vigia/shared';
import type { Db } from '@vigia/db';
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

/** Gathers host, apps, checks and outages and asks the shared rules for the light. */
export function createTrafficLightService({ db, serverId, latest, clock }: TrafficLightDeps): TrafficLightService {
  return {
    async compute() {
      const host = latest.getHost();
      const [checks, internetDownSince] = await Promise.all([
        queryChecksState(db, serverId),
        queryOpenOutageStart(db, serverId),
      ]);
      return computeTrafficLight({
        host: host?.status ?? null,
        hostAgeS: host ? (clock() - host.receivedAt.getTime()) / 1000 : null,
        apps: latest.getApps()?.snapshot.apps ?? [],
        checks,
        internetDownSince,
      });
    },
  };
}
