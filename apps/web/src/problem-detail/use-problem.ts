import { use, useCallback, useEffect, useState } from 'react';
import type { ProblemDetail, ProblemOccurrence, ProblemStatus } from '@vigia/shared';
import { apiFetch, ApiRequestError } from '../api/api-fetch.ts';
import { LiveContext } from '../live/live-context.ts';

export type ProblemLoad = 'loading' | 'ready' | 'not-found' | 'failed';

/**
 * One problem with its occurrences. Reloads when the server says `problems-changed`.
 * ApiError only lists auth codes, so a missing problem is told by its 404 status.
 */
export function useProblem(id: string) {
  const client = use(LiveContext);
  const [problem, setProblem] = useState<ProblemDetail | null>(null);
  const [events, setEvents] = useState<ProblemOccurrence[]>([]);
  const [load, setLoad] = useState<ProblemLoad>('loading');
  const [attempt, setAttempt] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([apiFetch(`/api/problems/${id}`), apiFetch(`/api/problems/${id}/events`)])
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
  }, [id, attempt]);

  useEffect(() => {
    if (!client) return;
    return client.subscribe('problems', () => {
      setAttempt((n) => n + 1);
    });
  }, [client]);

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
