import { useCallback, useEffect, useState } from 'react';
import type { RepairerKeyView } from '@vigia/shared';
import { createRepairerKey, listRepairerKeys, revokeRepairerKey } from '../../api/repairer-keys.ts';

/**
 * The repairer key of the server. `shownKey` holds the new key only until the person closes the dialog:
 * it is never put anywhere else (not in the list, not in storage).
 */
export function useRepairerKey() {
  const [items, setItems] = useState<RepairerKeyView[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [shownKey, setShownKey] = useState<string | null>(null);

  const reload = useCallback(() => {
    listRepairerKeys()
      .then((list) => {
        setItems(list);
        setFailed(false);
      })
      .catch(() => {
        setFailed(true);
      });
  }, []);
  useEffect(reload, [reload]);

  /** Asks for a new key. A refused code throws, so the code dialog shows the error and stays open. */
  const create = useCallback(
    async (code: string) => {
      const made = await createRepairerKey(code);
      setShownKey(made.key);
      reload();
    },
    [reload],
  );
  const revoke = useCallback(
    async (id: string) => {
      await revokeRepairerKey(id);
      reload();
    },
    [reload],
  );
  const hideKey = useCallback(() => {
    setShownKey(null);
  }, []);

  const active = items?.find((item) => item.revokedAt === null) ?? null;
  return { active, loaded: items !== null, failed, shownKey, create, revoke, hideKey };
}
