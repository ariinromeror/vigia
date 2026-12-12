import { useCallback, useEffect, useState } from 'react';
import type { NotifySettings } from '@vigia/shared';
import { apiFetch } from '../api/api-fetch.ts';

/** "Avisos al móvil" switch plus the external watchdog result. The switch saves at once. */
export function useNotifySettings() {
  const [settings, setSettings] = useState<NotifySettings | null>(null);
  const [failed, setFailed] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch('/api/settings/notify')
      .then((body) => {
        if (active) setSettings(body as NotifySettings);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setEnabled = useCallback((enabled: boolean) => {
    setSaveFailed(false);
    setSettings((current) => (current ? { ...current, enabled } : current));
    apiFetch('/api/settings/notify', { method: 'PUT', body: JSON.stringify({ enabled }) }).catch(
      () => {
        setSaveFailed(true);
        setSettings((current) => (current ? { ...current, enabled: !enabled } : current));
      },
    );
  }, []);

  return { settings, failed, saveFailed, setEnabled };
}
