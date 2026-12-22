import { useCallback, useEffect, useRef, useState } from 'react';
import type { NoiseRuleView } from '@vigia/shared';
import { apiFetch } from '../../api/api-fetch.ts';
import { backgroundInit } from '../../api/background-init.ts';
import { useReload } from '../../live/use-reload.ts';

/** The rules waiting for approval and the active ones. Reloads when problems change (a rule changes them). */
export function useNoiseRules() {
  const [rules, setRules] = useState<NoiseRuleView[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [actionFailed, setActionFailed] = useState(false);
  const { attempt, reload, takeNotice } = useReload('problems');
  const shown = useRef(false);

  useEffect(() => {
    let active = true;
    const background = takeNotice();
    apiFetch('/api/noise-rules', backgroundInit(background))
      .then((body) => {
        if (!active) return;
        shown.current = true;
        setRules((body as { items: NoiseRuleView[] }).items);
        setFailed(false);
      })
      .catch(() => {
        if (active && !(background && shown.current)) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [attempt, takeNotice]);

  /** Approves with one code. A refused code throws, so the code dialog can show it. */
  const approve = useCallback(
    async (ids: string[], code: string) => {
      await apiFetch('/api/noise-rules/approve', {
        method: 'POST',
        body: JSON.stringify({ ids, code }),
      });
      reload();
    },
    [reload],
  );

  /** Reject and remove: no code, they only make Vigía louder. */
  const send = useCallback(
    async (path: string, method: 'POST' | 'DELETE') => {
      setActionFailed(false);
      try {
        await apiFetch(path, { method });
        reload();
      } catch {
        setActionFailed(true);
        throw new Error('noise rule change failed');
      }
    },
    [reload],
  );
  const reject = useCallback((id: string) => send(`/api/noise-rules/${id}/reject`, 'POST'), [send]);
  const remove = useCallback((id: string) => send(`/api/noise-rules/${id}`, 'DELETE'), [send]);

  return { rules, failed, actionFailed, reload, approve, reject, remove };
}
