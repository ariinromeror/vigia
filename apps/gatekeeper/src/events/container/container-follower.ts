import type { LogLine } from '@vigia/shared';
import { GatekeeperError } from '../../errors.ts';

export interface ContainerFollowerDeps {
  listRunning: () => Promise<string[]>;
  follow: (app: string, sinceS: number, signal: AbortSignal) => AsyncIterable<LogLine>;
  onLine: (app: string, line: LogLine) => void;
  nowS: () => number;
  log: (line: string) => void;
}

export interface ContainerFollower {
  /** Opens a follow for each new or cut app and closes the ones that left. Call it every 15 s. */
  refresh(): Promise<void>;
  stop(): void;
}

const START_BACK_S = 120;

interface Follow {
  ctl: AbortController;
  lastSeenS: number | null;
  active: boolean;
}

/** Follows the logs of every running container, resuming from the last line seen after a cut. */
export function createContainerFollower(deps: ContainerFollowerDeps): ContainerFollower {
  const follows = new Map<string, Follow>();

  const run = async (app: string, f: Follow): Promise<void> => {
    f.active = true;
    try {
      const since = f.lastSeenS ?? deps.nowS() - START_BACK_S;
      for await (const line of deps.follow(app, since, f.ctl.signal)) {
        const seenS = Math.floor(Date.parse(line.at) / 1000);
        if (Number.isFinite(seenS)) f.lastSeenS = seenS;
        deps.onLine(app, line);
      }
    } catch (cause) {
      if (!f.ctl.signal.aborted) {
        const err = new GatekeeperError('GK_LOG_FOLLOW_FAILED', `log follow failed`, { cause });
        deps.log(`${err.code} ${app}`);
      }
    } finally {
      f.active = false;
    }
  };

  const closeAll = (names: Iterable<string>): void => {
    for (const app of names) {
      follows.get(app)?.ctl.abort();
      follows.delete(app);
    }
  };

  return {
    async refresh() {
      const running = await deps.listRunning();
      closeAll([...follows.keys()].filter((app) => !running.includes(app)));
      for (const app of running) {
        let f = follows.get(app);
        if (f === undefined) {
          f = { ctl: new AbortController(), lastSeenS: null, active: false };
          follows.set(app, f);
        }
        if (!f.active) void run(app, f);
      }
    },
    stop: () => { closeAll([...follows.keys()]); },
  };
}
