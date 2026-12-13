import { useCallback, useEffect, useState } from 'react';
import { readAiSettings, writeAiSettings, type AiSettings } from '../../api/connections.ts';

/** Language of explanations and the daily summary switch. Each change saves at once. */
export function useAiSettings() {
  const [settings, setSettings] = useState<AiSettings | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let active = true;
    readAiSettings()
      .then((body) => {
        if (active) setSettings(body);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const change = useCallback((next: Partial<Pick<AiSettings, 'language' | 'summary'>>) => {
    setSaveFailed(false);
    writeAiSettings(next)
      .then(setSettings)
      .catch(() => {
        setSaveFailed(true);
      });
  }, []);

  return { settings, saveFailed, change };
}
