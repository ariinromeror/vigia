import { use, useCallback, useEffect, useRef, useState } from 'react';
import { LiveContext } from './live-context.ts';

/**
 * When to load a screen again: on every change notice about `topic`, or when `reload` is called.
 * `takeNotice` says, once, whether this load comes from a notice and not from the person.
 */
export function useReload(topic: 'problems' | 'timeline') {
  const client = use(LiveContext);
  const [attempt, setAttempt] = useState(0);
  const noticed = useRef(false);

  useEffect(
    () =>
      client?.subscribe(topic, () => {
        noticed.current = true;
        setAttempt((n) => n + 1);
      }),
    [client, topic],
  );

  const reload = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);
  const takeNotice = useCallback(() => {
    const was = noticed.current;
    noticed.current = false;
    return was;
  }, []);
  return { attempt, reload, takeNotice };
}
