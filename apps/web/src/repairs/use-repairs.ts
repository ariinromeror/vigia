import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProposalView, RepairView, Scoreboard } from '@vigia/shared';
import { loadRepairs, loadScoreboard, loadWaitingProposals } from '../api/repairs.ts';
import { backgroundInit } from '../api/background-init.ts';
import { useReload } from '../live/use-reload.ts';

export interface RepairsData {
  scoreboard: Scoreboard;
  proposals: ProposalView[];
  todo: RepairView[];
  history: RepairView[];
}

/** Everything the Reparador screen shows. Reloads when problems change; `reload` is for after an approval. */
export function useRepairs() {
  const [data, setData] = useState<RepairsData | null>(null);
  const [failed, setFailed] = useState(false);
  const { attempt, reload, takeNotice } = useReload('problems');
  const shown = useRef(false);

  useEffect(() => {
    let active = true;
    const background = takeNotice();
    const init = backgroundInit(background);
    Promise.all([loadScoreboard(init), loadWaitingProposals(init), loadRepairs('to-repair', init), loadRepairs('history', init)])
      .then(([scoreboard, proposals, todo, history]) => {
        if (!active) return;
        shown.current = true;
        setData({ scoreboard, proposals, todo, history });
        setFailed(false);
      })
      .catch(() => {
        // A failed background reload keeps the screen, and any open approval, as they were.
        if (active && !(background && shown.current)) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [attempt, takeNotice]);

  const retry = useCallback(() => {
    setFailed(false);
    reload();
  }, [reload]);
  return { data, failed, retry, reload };
}
