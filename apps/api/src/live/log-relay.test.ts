import { describe, expect, it } from 'vitest';
import type { LogLine } from '@vigia/shared';
import { GatekeeperOpError, GatekeeperUnavailableError } from '../gatekeeper-client/index.ts';
import { type RelayEvent, createLogRelay } from './log-relay.ts';

const line = (text: string): LogLine => ({ at: '2026-01-01T00:00:00.000Z', stream: 'stdout', text });
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 10));

/** A stream that yields `lines`, then stays open until it is aborted. */
function openStream(lines: LogLine[], calls: AbortSignal[]) {
  return async function* (_name: string, _tail: number, signal: AbortSignal): AsyncGenerator<LogLine> {
    calls.push(signal);
    yield* lines;
    await new Promise<void>((resolve) => {
      signal.addEventListener('abort', () => {
        resolve();
      });
    });
  };
}

describe('log relay', () => {
  it('log relay opens one upstream for two subscribers and aborts after both leave', async () => {
    const calls: AbortSignal[] = [];
    const relay = createLogRelay({ stream: openStream([line('a')], calls) });
    const first: RelayEvent[] = [];
    const second: RelayEvent[] = [];
    const offFirst = relay.subscribe('web', (event) => first.push(event));
    const offSecond = relay.subscribe('web', (event) => second.push(event));
    await tick();
    expect(calls).toHaveLength(1);
    expect(first).toStrictEqual([{ type: 'line', line: line('a') }]);
    expect(second).toStrictEqual(first);
    offFirst();
    expect(calls[0]?.aborted).toBe(false);
    offSecond();
    expect(calls[0]?.aborted).toBe(true);
  });

  it('opens a new upstream when someone subscribes after the stream ended', async () => {
    let opened = 0;
    const relay = createLogRelay({
      stream: async function* () {
        opened += 1;
        await Promise.resolve();
        yield line('x');
      },
    });
    const events: RelayEvent[] = [];
    relay.subscribe('web', (event) => events.push(event));
    await tick();
    expect(events.at(-1)).toStrictEqual({ type: 'end', code: 'LOG_STREAM_ENDED' });
    relay.subscribe('web', (event) => events.push(event));
    await tick();
    expect(opened).toBe(2);
  });

  it('tells subscribers the code of a failed stream', async () => {
    const codes: string[] = [];
    const failWith = (error: Error) =>
      createLogRelay({
        stream: async function* () {
          await Promise.resolve();
          yield* [] as LogLine[];
          throw error;
        },
      });
    for (const error of [new GatekeeperUnavailableError('down'), new GatekeeperOpError('GK_APP_NOT_FOUND', 404, 'no')]) {
      failWith(error).subscribe('web', (event) => {
        if (event.type === 'end') codes.push(event.code);
      });
      await tick();
    }
    expect(codes).toStrictEqual(['GATEKEEPER_UNAVAILABLE', 'GK_APP_NOT_FOUND']);
  });

  it('a listener that throws does not stop the others', async () => {
    const relay = createLogRelay({ stream: openStream([line('a')], []) });
    const received: RelayEvent[] = [];
    relay.subscribe('web', () => {
      throw new Error('broken listener');
    });
    relay.subscribe('web', (event) => received.push(event));
    await tick();
    expect(received).toHaveLength(1);
    relay.closeAll();
  });

  it('aborting does not throw nor notify, and closeAll aborts every stream', async () => {
    const calls: AbortSignal[] = [];
    const relay = createLogRelay({ stream: openStream([], calls) });
    const events: RelayEvent[] = [];
    const off = relay.subscribe('web', (event) => events.push(event));
    relay.subscribe('api', (event) => events.push(event));
    await tick();
    off();
    off();
    relay.closeAll();
    await tick();
    expect(calls.map((signal) => signal.aborted)).toStrictEqual([true, true]);
    expect(events).toStrictEqual([]);
  });
});
