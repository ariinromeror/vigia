import { useCallback, useEffect, useState } from 'react';
import type { ProblemDetail, ProblemOccurrence, ProblemStatus } from '@vigia/shared';
import { apiFetch, ApiRequestError } from '../api/api-fetch.ts';
import { backgroundInit } from '../api/background-init.ts';
import { useReload } from '../live/use-reload.ts';

export type ProblemLoad = 'loading' | 'ready' | 'not-found' | 'failed';

/**
 * One problem with its occurrences. Reloads when the server says `problems-changed`.
 * ApiError only lists auth codes, so a missing problem is told by its 404 status.
 */
export function useProblem(id: string) {
  const [problem, setProblem] = useState<ProblemDetail | null>(null);
  const [events, setEvents] = useState<ProblemOccurrence[]>([]);
  const [load, setLoad] = useState<ProblemLoad>('loading');
  const { attempt, takeNotice } = useReload('problems');
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const init = backgroundInit(takeNotice());
    Promise.all([apiFetch(`/api/problems/${id}`, init), apiFetch(`/api/problems/${id}/events`, init)])
      .then(([body, list]) => {
        if (!active) return;
        setProblem(body as ProblemDetail);
        setEvents(list as ProblemOccurrence[]);
        setLoad('ready');
      })
      .catch((error: unknown) => {
        if (!active) return;
        const missing = error instanceof ApiRequestError && error.status === 404;
        setLoad(missing ? 'not-found' : 'failed');
      });
    return () => {
      active = false;
    };
  }, [id, attempt, takeNotice]);

  const changeStatus = useCallback(
    (status: ProblemStatus) => {
      setSaveFailed(false);
      apiFetch(`/api/problems/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
        .then((body) => {
          setProblem(body as ProblemDetail);
        })
        .catch(() => {
          setSaveFailed(true);
        });
    },
    [id],
  );

  return { problem, events, load, saveFailed, changeStatus };
}
