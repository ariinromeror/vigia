import { useCallback, useEffect, useState } from 'react';
import type { PasskeyView } from '@vigia/shared';
import { listPasskeys } from '../../api/passkeys.ts';

/** The devices that can sign in with face or fingerprint. Call reload() after adding or removing one. */
export function usePasskeys() {
  const [items, setItems] = useState<PasskeyView[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    listPasskeys()
      .then((list) => {
        if (!active) return;
        setItems(list);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const reload = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);
  return { items, failed, reload };
}
