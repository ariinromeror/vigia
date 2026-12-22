import { use, useCallback, useEffect, useState } from 'react';
import type { ProposalView, RepairView, Scoreboard } from '@vigia/shared';
import { loadRepairs, loadScoreboard, loadWaitingProposals } from '../api/repairs.ts';
import { LiveContext } from '../live/live-context.ts';

export interface RepairsData {
  scoreboard: Scoreboard;
  proposals: ProposalView[];
  todo: RepairView[];
  history: RepairView[];
}

/** Everything the Reparador screen shows. Reloads when problems change; `reload` is for after an approval. */
export function useRepairs() {
  const client = use(LiveContext);
  const [data, setData] = useState<RepairsData | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([loadScoreboard(), loadWaitingProposals(), loadRepairs('to-repair'), loadRepairs('history')])
      .then(([scoreboard, proposals, todo, history]) => {
        if (!active) return;
        setData({ scoreboard, proposals, todo, history });
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  useEffect(() => {
    if (!client) return;
    return client.subscribe('problems', () => {
      setAttempt((n) => n + 1);
    });
  }, [client]);

  const reload = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);
  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);
  return { data, failed, retry, reload };
}
