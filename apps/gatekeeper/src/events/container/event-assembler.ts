import type { LogLine } from '@vigia/shared';

export interface AssembledEvent {
  at: string;
  /** Stream of the line that opened the event. */
  stream: LogLine['stream'];
  message: string;
}

export interface AssemblerOptions {
  windowMs: number;
  maxLines: number;
  maxChars: number;
  emit: (event: AssembledEvent) => void;
  now: () => number;
}

export interface EventAssembler {
  push(line: LogLine, isError: boolean): void;
  /** Emits the open event if nothing was added for `windowMs`. Call it on a short timer. */
  tick(): void;
  /** Emits the open event now. */
  flush(): void;
}

const CONTINUATION = /^([ \t]|Caused by:|\.\.\. \d+ more)/;
const PYTHON_HEAD = 'Traceback (most recent call last):';
const PYTHON_LAST = /^[\w.]+(Error|Exception|Exit|Interrupt)\b/;

interface Open {
  at: string;
  stream: LogLine['stream'];
  lines: string[];
  lastMs: number;
  python: boolean;
}

/** Joins an error line with its stack lines (Node, Java, Python) into one event. One assembler per app. */
export function createEventAssembler(opts: AssemblerOptions): EventAssembler {
  let open: Open | undefined;

  const flush = (): void => {
    if (open === undefined) return;
    const message = open.lines.join('\n').slice(0, opts.maxChars);
    const { at, stream } = open;
    open = undefined;
    opts.emit({ at, stream, message });
  };

  const add = (cur: Open, text: string): void => {
    if (cur.lines.length < opts.maxLines) cur.lines.push(text);
    cur.lastMs = opts.now();
  };

  const push = (line: LogLine, isError: boolean): void => {
    if (open !== undefined && opts.now() - open.lastMs > opts.windowMs) flush();
    if (open?.python === true && !CONTINUATION.test(line.text)) {
      // The first unindented line of a traceback is its final error line, which closes the event.
      if (PYTHON_LAST.test(line.text)) {
        add(open, line.text);
        flush();
        return;
      }
    }
    if (open !== undefined && CONTINUATION.test(line.text)) {
      add(open, line.text);
      return;
    }
    if (CONTINUATION.test(line.text)) return;
    flush();
    if (isError) open = { at: line.at, stream: line.stream, lines: [line.text], lastMs: opts.now(), python: line.text.startsWith(PYTHON_HEAD) };
  };

  const tick = (): void => {
    if (open !== undefined && opts.now() - open.lastMs > opts.windowMs) flush();
  };

  return { push, tick, flush };
}
