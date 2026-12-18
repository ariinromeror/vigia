import { use, useCallback, useEffect, useState } from 'react';
import type { NoiseRuleView } from '@vigia/shared';
import { apiFetch } from '../../api/api-fetch.ts';
import { LiveContext } from '../../live/live-context.ts';

/** The rules waiting for approval and the active ones. Reloads when problems change (a rule changes them). */
export function useNoiseRules() {
  const client = use(LiveContext);
  const [rules, setRules] = useState<NoiseRuleView[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [actionFailed, setActionFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch('/api/noise-rules')
      .then((body) => {
        if (!active) return;
        setRules((body as { items: NoiseRuleView[] }).items);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  useEffect(() => client?.subscribe('problems', reload), [client, reload]);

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
