import { createConnection } from 'node:net';
import { GatekeeperError } from '../../errors.ts';
import { type JournalEntry, parseJournalLine } from './parse-journal-line.ts';

export interface JournalReaderDeps {
  socketPath: string;
  onEntry: (entry: JournalEntry) => void;
  log: (line: string) => void;
  /** Waits between reconnects after the relay closed, growing with each failure. */
  backoffMs: number[];
  /** Wait between tries while the socket does not exist. Defaults to 30 s. */
  unavailableRetryMs?: number;
}

const MAX_LINE_BYTES = 64 * 1024;
const NEWLINE = 0x0a;
const UNAVAILABLE_RETRY_MS = 30_000;

/** Connects to the host relay socket and passes every journal entry on. Never throws: it logs and retries. */
export function startJournalReader(deps: JournalReaderDeps): { stop(): void } {
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  let socket: ReturnType<typeof createConnection> | undefined;
  let attempt = 0;
  let unavailableLogged = false;

  const retryIn = (ms: number): void => {
    if (!stopped) timer = setTimeout(connect, ms);
  };

  function connect(): void {
    let buf = Buffer.alloc(0);
    let discarding = false;
    let connected = false;
    const conn = createConnection(deps.socketPath);
    socket = conn;

    const handleLine = (bytes: Buffer): void => {
      if (bytes.length > MAX_LINE_BYTES) return;
      const entry = parseJournalLine(bytes.toString('utf8'));
      if (entry !== null) deps.onEntry(entry);
    };

    conn.on('connect', () => {
      connected = true;
      unavailableLogged = false;
    });
    conn.on('data', (chunk: Buffer) => {
      attempt = 0;
      buf = Buffer.concat([buf, chunk]);
      for (let end = buf.indexOf(NEWLINE); end !== -1; end = buf.indexOf(NEWLINE)) {
        const line = buf.subarray(0, end);
        buf = buf.subarray(end + 1);
        if (discarding) discarding = false;
        else handleLine(line);
      }
      if (buf.length > MAX_LINE_BYTES) {
        // A line that long is dropped; keep ignoring bytes until its line break arrives.
        discarding = true;
        buf = Buffer.alloc(0);
      }
    });
    conn.on('error', () => {
      // Handled by 'close', which always follows.
    });
    conn.on('close', () => {
      if (stopped) return;
      if (!connected) {
        if (!unavailableLogged) {
          const err = new GatekeeperError('GK_JOURNAL_UNAVAILABLE', 'journal relay socket cannot be opened');
          deps.log(`${err.code} ${err.message}`);
          unavailableLogged = true;
        }
        retryIn(deps.unavailableRetryMs ?? UNAVAILABLE_RETRY_MS);
        return;
      }
      const wait = deps.backoffMs[Math.min(attempt, deps.backoffMs.length - 1)] ?? UNAVAILABLE_RETRY_MS;
      attempt += 1;
      retryIn(wait);
    });
  }

  connect();
  return {
    stop() {
      stopped = true;
      if (timer !== undefined) clearTimeout(timer);
      socket?.destroy();
    },
  };
}
