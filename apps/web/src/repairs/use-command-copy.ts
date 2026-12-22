import { useCallback, useEffect, useRef, useState } from 'react';
import { isDemo } from '../api/network.ts';

export type CopyNotice = 'copied' | 'demo' | null;

/** Copies a command to the clipboard and says so. In the demo nothing is copied or opened: it only says that. */
export function useCommandCopy() {
  const [notice, setNotice] = useState<CopyNotice>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const say = useCallback((next: CopyNotice) => {
    clearTimeout(timer.current);
    setNotice(next);
    timer.current = setTimeout(() => {
      setNotice(null);
    }, 4000);
  }, []);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  const copy = useCallback(
    (text: string) => {
      if (isDemo()) {
        say('demo');
        return;
      }
      navigator.clipboard.writeText(text).then(
        () => {
          say('copied');
        },
        () => {
          say(null);
        },
      );
    },
    [say],
  );
  const demoOpen = useCallback(() => {
    say('demo');
  }, [say]);
  return { notice, copy, demoOpen };
}
