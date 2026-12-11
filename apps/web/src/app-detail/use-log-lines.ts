import { use, useEffect, useState } from 'react';
import type { LogLine } from '@vigia/shared';
import { LiveContext } from '../live/live-context.ts';

export const MAX_LOG_LINES = 1000;

export interface KeptLine extends LogLine {
  id: number;
}

/** Live log lines of a container: only the last 1000 are kept. Unsubscribes on leaving or renaming. */
export function useLogLines(name: string): KeptLine[] {
  const client = use(LiveContext);
  const [kept, setKept] = useState<{ name: string; lines: KeptLine[] }>({ name, lines: [] });

  useEffect(() => {
    if (!client) return;
    let nextId = 0;
    setKept({ name, lines: [] });
    return client.subscribe(`logs:${name}`, (message) => {
      if (message.type !== 'log') return;
      const line = { ...message.line, id: nextId++ };
      setKept((current) => ({
        name,
        lines: [...(current.name === name ? current.lines : []), line].slice(-MAX_LOG_LINES),
      }));
    });
  }, [client, name]);

  return kept.name === name ? kept.lines : [];
}
