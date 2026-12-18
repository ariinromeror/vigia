import { use, useCallback, useEffect, useState } from 'react';
import type { EventSource, ProblemScope, ProblemStatus, ProblemSummary } from '@vigia/shared';
import { apiFetch } from '../api/api-fetch.ts';
import { LiveContext } from '../live/live-context.ts';

export interface ProblemFilters {
  q?: string;
  app?: string;
  source?: EventSource | undefined;
  status?: ProblemStatus | undefined;
  scope?: ProblemScope | undefined;
  page?: number;
}

export interface ProblemsList {
  items: ProblemSummary[];
  total: number;
  page: number;
  pageSize: number;
}

/** "/api/problems?..." with only the active filters, in the order q, app, source, status, scope, page. `real` is the server's default, so it is left out. */
export function problemsUrl(filters: ProblemFilters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.app) params.set('app', filters.app);
  if (filters.source) params.set('source', filters.source);
  if (filters.status) params.set('status', filters.status);
  if (filters.scope && filters.scope !== 'real') params.set('scope', filters.scope);
  if (filters.page && filters.page > 1) params.set('page', String(filters.page));
  const query = params.toString();
  return query === '' ? '/api/problems' : `/api/problems?${query}`;
}

/** One page of problems. Reloads when the server says `problems-changed`. `apps` keeps every app seen so far. */
export function useProblems(filters: ProblemFilters) {
  const client = use(LiveContext);
  const [data, setData] = useState<ProblemsList | null>(null);
  const [failed, setFailed] = useState(false);
  const [apps, setApps] = useState<string[]>([]);
  const [attempt, setAttempt] = useState(0);
  const url = problemsUrl(filters);

  useEffect(() => {
    let active = true;
    apiFetch(url)
      .then((body) => {
        if (!active) return;
        const list = body as ProblemsList;
        setData(list);
        setFailed(false);
        setApps((known) => [...new Set([...known, ...list.items.flatMap((p) => p.apps)])].sort());
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [url, attempt]);

  useEffect(() => {
    if (!client) return;
    return client.subscribe('problems', () => {
      setAttempt((n) => n + 1);
    });
  }, [client]);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);
  return { data, failed, apps, retry };
}
