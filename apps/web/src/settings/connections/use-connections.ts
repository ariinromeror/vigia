import { useCallback, useEffect, useState } from 'react';
import {
  listConnections,
  removeConnection,
  saveConnection,
  testConnection,
  type Connection,
  type Provider,
} from '../../api/connections.ts';

export type TestState = 'idle' | 'testing' | 'ok' | 'failed';

/** The saved AI keys (only their last 4), plus save, remove and test. */
export function useConnections() {
  const [items, setItems] = useState<Connection[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tests, setTests] = useState<Partial<Record<Provider, TestState>>>({});

  const reload = useCallback(() => {
    listConnections()
      .then((list) => {
        setItems(list);
        setFailed(false);
      })
      .catch(() => {
        setFailed(true);
      });
  }, []);
  useEffect(reload, [reload]);

  const save = useCallback(
    async (provider: Provider, key: string, code: string) => {
      await saveConnection(provider, key, code);
      setTests((current) => ({ ...current, [provider]: 'idle' }));
      reload();
    },
    [reload],
  );

  const remove = useCallback(
    async (provider: Provider, code: string) => {
      await removeConnection(provider, code);
      reload();
    },
    [reload],
  );

  const test = useCallback((provider: Provider) => {
    setTests((current) => ({ ...current, [provider]: 'testing' }));
    testConnection(provider)
      .then(() => {
        setTests((current) => ({ ...current, [provider]: 'ok' }));
      })
      .catch(() => {
        setTests((current) => ({ ...current, [provider]: 'failed' }));
      });
  }, []);

  return { items, failed, tests, save, remove, test };
}
