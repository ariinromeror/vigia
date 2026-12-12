import { useCallback, useEffect, useState } from 'react';
import type { AlertRuleConfig, AlertRuleId } from '@vigia/shared';
import { apiFetch, ApiRequestError } from '../api/api-fetch.ts';

export interface RuleUpdate {
  id: AlertRuleId;
  enabled: boolean;
  params: Record<string, number>;
}

/** What the API said about a refused save: which rule and which number (when it knows). */
export type SaveResult =
  | { ok: true }
  | {
      ok: false;
      invalid?: { rule: string | undefined; field: string | undefined };
      network: boolean;
    };

function put(rules: RuleUpdate[]): Promise<AlertRuleConfig[]> {
  return apiFetch('/api/alerts/rules', {
    method: 'PUT',
    body: JSON.stringify({ rules }),
  }) as Promise<AlertRuleConfig[]>;
}

/** Alert rules: loading, the on/off switches (saved at once) and the numbers (saved by section). */
export function useAlertRules() {
  const [rules, setRules] = useState<AlertRuleConfig[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [switchFailed, setSwitchFailed] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch('/api/alerts/rules')
      .then((body) => {
        if (active) setRules(body as AlertRuleConfig[]);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setEnabled = useCallback((id: AlertRuleId, enabled: boolean) => {
    setRules((list) => list && list.map((r) => (r.id === id ? { ...r, enabled } : r)));
  }, []);

  const toggle = useCallback(
    (id: AlertRuleId, enabled: boolean) => {
      setSwitchFailed(false);
      setEnabled(id, enabled);
      put([{ id, enabled, params: {} }]).catch(() => {
        setSwitchFailed(true);
        setEnabled(id, !enabled);
      });
    },
    [setEnabled],
  );

  const save = useCallback(async (updates: RuleUpdate[]): Promise<SaveResult> => {
    try {
      setRules(await put(updates));
      return { ok: true };
    } catch (error) {
      const refused = error instanceof ApiRequestError && error.status === 400;
      if (!refused) return { ok: false, network: true };
      const { rule, field } = (error.body ?? {}) as { rule?: string; field?: string };
      return { ok: false, network: false, invalid: { rule, field } };
    }
  }, []);

  return { rules, failed, switchFailed, toggle, save };
}
