import { useCallback, useEffect, useRef, useState } from 'react';
import type { EventSource, ProblemScope, ProblemStatus, ProblemSummary } from '@vigia/shared';
import { apiFetch } from '../api/api-fetch.ts';
import { backgroundInit } from '../api/background-init.ts';
import { useReload } from '../live/use-reload.ts';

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
  const [data, setData] = useState<ProblemsList | null>(null);
  const [failed, setFailed] = useState(false);
  const [apps, setApps] = useState<string[]>([]);
  const { attempt, reload, takeNotice } = useReload('problems');
  const url = problemsUrl(filters);
  const shown = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const background = takeNotice();
    apiFetch(url, backgroundInit(background))
      .then((body) => {
        if (!active) return;
        const list = body as ProblemsList;
        shown.current = url;
        setData(list);
        setFailed(false);
        setApps((known) => [...new Set([...known, ...list.items.flatMap((p) => p.apps)])].sort());
      })
      .catch(() => {
        // A failed background reload leaves what was already on screen.
        if (active && !(background && shown.current === url)) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [url, attempt, takeNotice]);

  const retry = useCallback(() => {
    setFailed(false);
    reload();
  }, [reload]);
  return { data, failed, apps, retry };
}
