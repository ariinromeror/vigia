import { LogLine } from '@vigia/shared';
import { GatekeeperUnavailableError } from './errors.ts';
import { DEFAULT_TIMEOUT_MS, type GatekeeperDeps, postOp } from './post-op.ts';

function parseLine(text: string): LogLine {
  try {
    return LogLine.parse(JSON.parse(text));
  } catch (cause) {
    throw new GatekeeperUnavailableError('gatekeeper streamLogs: a line is not a valid log line', { cause });
  }
}

/** Opens the log stream. The time limit only covers the wait for the headers. */
async function openStream(deps: GatekeeperDeps, name: string, tail: number, signal: AbortSignal): Promise<Response> {
  const headerLimit = new AbortController();
  const timer = setTimeout(() => {
    headerLimit.abort(new DOMException('header timeout', 'TimeoutError'));
  }, deps.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  try {
    return await postOp(deps, 'streamLogs', { name, tail }, AbortSignal.any([signal, headerLimit.signal]));
  } finally {
    clearTimeout(timer);
  }
}

/** Streams the log lines of an app. Ends quietly when `signal` aborts. */
export async function* streamGatekeeperLogs(
  deps: GatekeeperDeps,
  name: string,
  tail: number,
  signal: AbortSignal,
): AsyncGenerator<LogLine> {
  let res: Response;
  try {
    res = await openStream(deps, name, tail, signal);
  } catch (err) {
    if (signal.aborted) return;
    throw err;
  }
  const reader = res.body?.pipeThrough(new TextDecoderStream()).getReader();
  if (reader === undefined) throw new GatekeeperUnavailableError('gatekeeper streamLogs: answer has no body');
  let pending = '';
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      pending += chunk.value;
      const lines = pending.split('\n');
      pending = lines.pop() ?? '';
      for (const text of lines) if (text.trim() !== '') yield parseLine(text);
    }
    if (pending.trim() !== '') yield parseLine(pending);
  } catch (err) {
    if (signal.aborted) return;
    if (err instanceof GatekeeperUnavailableError) throw err;
    throw new GatekeeperUnavailableError('gatekeeper streamLogs: stream broke', { cause: err });
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
