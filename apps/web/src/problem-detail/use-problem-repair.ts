import { useCallback, useEffect, useState } from 'react';
import type { RepairView } from '@vigia/shared';
import { leaveForRepair, loadProblemRepair } from '../api/problem-repair.ts';

type Load = 'loading' | 'ready' | 'failed';

/** What the Reparador already has for one problem and the repository to open, plus «Dejar para reparar». */
export function useProblemRepair(problemId: string, enabled: boolean) {
  const [load, setLoad] = useState<Load>('loading');
  const [repair, setRepair] = useState<RepairView | null>(null);
  const [repo, setRepo] = useState<string | null>(null);
  const [leaveFailed, setLeaveFailed] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    loadProblemRepair(problemId).then(
      (data) => {
        if (!active) return;
        setRepair(data.repair);
        setRepo(data.repo);
        setLoad('ready');
      },
      () => {
        if (active) setLoad('failed');
      },
    );
    return () => {
      active = false;
    };
  }, [problemId, enabled]);

  const leave = useCallback(() => {
    setLeaveFailed(false);
    leaveForRepair(problemId).then(setRepair, () => {
      setLeaveFailed(true);
    });
  }, [problemId]);

  return { load, repair, repo, leave, leaveFailed };
}
