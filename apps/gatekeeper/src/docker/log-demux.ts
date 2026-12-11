import { Transform, type TransformCallback } from 'node:stream';
import type { LogLine } from '@vigia/shared';

export const MAX_LINE_CHARS = 16_384;
const HEADER_BYTES = 8;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000b-\u001f\u007f]/g;

/** Turns "<timestamp> <text>" into a LogLine: clean utf8, no control characters, capped length. */
function toLine(stream: LogLine['stream'], raw: Buffer): LogLine {
  const text = raw.toString('utf8').replace(/\r?\n$/, '');
  const space = text.indexOf(' ');
  const at = space === -1 ? text : text.slice(0, space);
  const rest = space === -1 ? '' : text.slice(space + 1);
  return { at, stream, text: rest.replace(CONTROL_CHARS, '').slice(0, MAX_LINE_CHARS) };
}

/**
 * Splits a Docker log stream into LogLine objects.
 * Without a TTY Docker multiplexes frames [stream,0,0,0,size BE32] + payload; with a TTY it is plain text.
 */
export function createLogDemuxer(tty: boolean): Transform {
  let pending = Buffer.alloc(0);

  const drainFrames = (out: Transform): void => {
    while (pending.length >= HEADER_BYTES) {
      const size = pending.readUInt32BE(4);
      if (pending.length < HEADER_BYTES + size) return;
      const stream = pending[0] === 2 ? 'stderr' : 'stdout';
      out.push(toLine(stream, pending.subarray(HEADER_BYTES, HEADER_BYTES + size)));
      pending = pending.subarray(HEADER_BYTES + size);
    }
  };

  const drainText = (out: Transform): void => {
    for (let nl = pending.indexOf(10); nl !== -1; nl = pending.indexOf(10)) {
      out.push(toLine('stdout', pending.subarray(0, nl)));
      pending = pending.subarray(nl + 1);
    }
    // A line that never ends is cut instead of growing without limit.
    if (pending.length > MAX_LINE_CHARS * 4) {
      out.push(toLine('stdout', pending));
      pending = Buffer.alloc(0);
    }
  };

  return new Transform({
    readableObjectMode: true,
    transform(chunk: Buffer, _enc, done: TransformCallback) {
      pending = Buffer.concat([pending, chunk]);
      if (tty) drainText(this);
      else drainFrames(this);
      done();
    },
    flush(done: TransformCallback) {
      if (tty && pending.length > 0) this.push(toLine('stdout', pending));
      done();
    },
  });
}
