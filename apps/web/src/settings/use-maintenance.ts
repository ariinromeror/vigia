import { useCallback, useEffect, useState } from 'react';
import type { MaintenanceInput, MaintenanceWindow } from '@vigia/shared';
import { apiFetch } from '../api/api-fetch.ts';

export type MaintenanceFailure = 'start' | 'end' | 'extend' | null;

/** Active quiet periods and the three things you can do with them. Windows come back from the server on each change. */
export function useMaintenance() {
  const [windows, setWindows] = useState<MaintenanceWindow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [failure, setFailure] = useState<MaintenanceFailure>(null);

  useEffect(() => {
    let active = true;
    apiFetch('/api/maintenance')
      .then((body) => {
        if (active) setWindows(body as MaintenanceWindow[]);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const start = useCallback(async (input: MaintenanceInput) => {
    setFailure(null);
    try {
      const created = (await apiFetch('/api/maintenance', {
        method: 'POST',
        body: JSON.stringify(input),
      })) as MaintenanceWindow;
      setWindows((all) => [...(all ?? []), created]);
    } catch {
      setFailure('start');
    }
  }, []);

  const change = useCallback(async (id: string, action: 'end' | 'extend') => {
    setFailure(null);
    try {
      const updated = (await apiFetch(`/api/maintenance/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      })) as MaintenanceWindow;
      setWindows((all) =>
        (all ?? []).flatMap((w) => (w.id !== id ? [w] : updated.endedAt ? [] : [updated])),
      );
    } catch {
      setFailure(action);
    }
  }, []);

  return { windows, failed, failure, start, change };
}
