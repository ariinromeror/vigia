import type { LogLine, RawEvent } from '@vigia/shared';
import { eventKey } from '../send/event-key.ts';
import { detectErrorLine } from './detect-error.ts';
import { type EventAssembler, createEventAssembler } from './event-assembler.ts';

export interface ContainerEventsDeps {
  emit: (event: RawEvent) => void;
  now: () => number;
}

export interface ContainerEvents {
  onLine(app: string, line: LogLine): void;
  /** Emits the events whose stack lines stopped arriving. Call it every 100 ms or so. */
  tick(): void;
  flushAll(): void;
}

const WINDOW_MS = 300;
const MAX_LINES = 30;
const MAX_CHARS = 4096;

// Docker stamps lines with nanoseconds; Date only reads milliseconds.
function toIso(dockerAt: string, nowMs: number): string {
  const ms = Date.parse(dockerAt.replace(/(\.\d{3})\d*Z$/, '$1Z'));
  return new Date(Number.isNaN(ms) ? nowMs : ms).toISOString();
}

/** Detects errors in the log lines of each app, joins their stack lines and emits RawEvents. */
export function createContainerEvents(deps: ContainerEventsDeps): ContainerEvents {
  const assemblers = new Map<string, EventAssembler>();
  const assemblerFor = (app: string): EventAssembler => {
    let asm = assemblers.get(app);
    if (asm === undefined) {
      asm = createEventAssembler({
        windowMs: WINDOW_MS,
        maxLines: MAX_LINES,
        maxChars: MAX_CHARS,
        now: deps.now,
        emit: ({ at, stream, message }) => {
          if (message.trim() === '') return;
          deps.emit({
            key: eventKey(['container', app, at, stream, message]),
            at: toIso(at, deps.now()),
            source: 'container',
            kind: 'app-error',
            app,
            unit: null,
            message,
            fields: {},
          });
        },
      });
      assemblers.set(app, asm);
    }
    return asm;
  };

  return {
    onLine(app, line) {
      const { isError } = detectErrorLine(line);
      assemblerFor(app).push(line, isError);
    },
    tick: () => { assemblers.forEach((a) => { a.tick(); }); },
    flushAll: () => { assemblers.forEach((a) => { a.flush(); }); },
  };
}
