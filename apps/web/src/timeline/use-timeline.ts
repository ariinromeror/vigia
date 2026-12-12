import { use, useCallback, useEffect, useState } from 'react';
import type { TimelineEvent, TimelineKind } from '@vigia/shared';
import { apiFetch } from '../api/api-fetch.ts';
import { LiveContext } from '../live/live-context.ts';
import { DEFAULT_DAYS, type RangeDays } from './timeline-kinds.ts';

export interface TimelineFilters {
  q?: string | undefined;
  app?: string | undefined;
  kinds: TimelineKind[];
  /** "Last N days"; 7 when missing. */
  days?: RangeDays | undefined;
}

export interface TimelineList {
  events: TimelineEvent[];
  truncated: boolean;
}

const DAY_MS = 24 * 3600 * 1000;

/** "/api/timeline?from=…&kind=a&kind=b&app=…&q=…": `from` is always sent, the rest only when active. */
export function timelineUrl(filters: TimelineFilters, now = Date.now()): string {
  const params = new URLSearchParams();
  params.set('from', new Date(now - (filters.days ?? DEFAULT_DAYS) * DAY_MS).toISOString());
  for (const kind of filters.kinds) params.append('kind', kind);
  if (filters.app) params.set('app', filters.app);
  if (filters.q) params.set('q', filters.q);
  return `/api/timeline?${params.toString()}`;
}

/** Events of the last N days. Reloads when the server says `timeline-changed`. `apps` keeps every app seen so far. */
export function useTimeline(filters: TimelineFilters) {
  const client = use(LiveContext);
  const [data, setData] = useState<TimelineList | null>(null);
  const [failed, setFailed] = useState(false);
  const [apps, setApps] = useState<string[]>([]);
  const [attempt, setAttempt] = useState(0);
  const { q, app, days } = filters;
  const kindsKey = filters.kinds.join();

  useEffect(() => {
    let active = true;
    const kinds = kindsKey === '' ? [] : (kindsKey.split(',') as TimelineKind[]);
    apiFetch(timelineUrl({ q, app, days, kinds }))
      .then((body) => {
        if (!active) return;
        const list = body as TimelineList;
        setData(list);
        setFailed(false);
        const seen = list.events.flatMap((e) => (e.app ? [e.app] : []));
        setApps((known) => [...new Set([...known, ...seen])].sort());
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [q, app, days, kindsKey, attempt]);

  useEffect(() => {
    if (!client) return;
    return client.subscribe('timeline', () => {
      setAttempt((n) => n + 1);
    });
  }, [client]);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);
  return { data, failed, apps, retry };
}
