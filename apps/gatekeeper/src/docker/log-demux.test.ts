import type { LogLine } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { createLogDemuxer } from './log-demux.ts';

const AT = '2026-05-01T10:00:00.000000000Z';

function frame(stream: 1 | 2, text: string): Buffer {
  const payload = Buffer.from(text);
  const header = Buffer.alloc(8);
  header[0] = stream;
  header.writeUInt32BE(payload.length, 4);
  return Buffer.concat([header, payload]);
}

async function run(tty: boolean, chunks: Buffer[]): Promise<LogLine[]> {
  const demux = createLogDemuxer(tty);
  const lines: LogLine[] = [];
  demux.on('data', (line: LogLine) => lines.push(line));
  const done = new Promise<void>((resolve, reject) => demux.on('end', resolve).on('error', reject));
  for (const chunk of chunks) demux.write(chunk);
  demux.end();
  await done;
  return lines;
}

describe('createLogDemuxer', () => {
  it('splits multiplexed frames', async () => {
    const lines = await run(false, [frame(1, `${AT} one\n`), frame(1, `${AT} two\n`)]);
    expect(lines).toEqual([
      { at: AT, stream: 'stdout', text: 'one' },
      { at: AT, stream: 'stdout', text: 'two' },
    ]);
  });

  it('header split across two chunks', async () => {
    const whole = frame(1, `${AT} hello\n`);
    const lines = await run(false, [whole.subarray(0, 3), whole.subarray(3, 12), whole.subarray(12)]);
    expect(lines).toEqual([{ at: AT, stream: 'stdout', text: 'hello' }]);
  });

  it('two frames in one chunk', async () => {
    const lines = await run(false, [Buffer.concat([frame(1, `${AT} a\n`), frame(2, `${AT} b\n`)])]);
    expect(lines.map((l) => l.text)).toEqual(['a', 'b']);
  });

  it('stderr frame marked stderr', async () => {
    const lines = await run(false, [frame(2, `${AT} boom\n`)]);
    expect(lines).toEqual([{ at: AT, stream: 'stderr', text: 'boom' }]);
  });

  it('tty stream splits by newline', async () => {
    const lines = await run(true, [Buffer.from(`${AT} first\n${AT} sec`), Buffer.from('ond\n'), Buffer.from(`${AT} last`)]);
    expect(lines).toEqual([
      { at: AT, stream: 'stdout', text: 'first' },
      { at: AT, stream: 'stdout', text: 'second' },
      { at: AT, stream: 'stdout', text: 'last' },
    ]);
  });

  it('cuts lines over 16 KB', async () => {
    const lines = await run(false, [frame(1, `${AT} ${'x'.repeat(20_000)}\n`)]);
    expect(lines[0]?.text.length).toBe(16_384);
  });

  it('strips control characters except tab', async () => {
    const lines = await run(false, [frame(1, `${AT} a\u0000b\u001b[0mc\td\n`)]);
    expect(lines[0]?.text).toBe('ab[0mc\td');
  });
});
