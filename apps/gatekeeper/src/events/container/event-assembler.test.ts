import { describe, expect, it } from 'vitest';
import { createEventAssembler } from './event-assembler.ts';

function setup() {
  let t = 0;
  const events: { at: string; stream: string; message: string }[] = [];
  const asm = createEventAssembler({ windowMs: 300, maxLines: 30, maxChars: 4096, emit: (e) => events.push(e), now: () => t });
  const line = (text: string, at = 'T1') => ({ at, stream: 'stderr' as const, text });
  return { asm, events, line, advance: (ms: number) => { t += ms; } };
}

describe('createEventAssembler', () => {
  it('node stack with 12 at-lines is one event', () => {
    const { asm, events, line } = setup();
    asm.push(line('Error: boom'), true);
    for (let i = 0; i < 12; i++) asm.push(line(`    at fn${String(i)} (file.js:1:1)`), true);
    asm.flush();
    expect(events).toHaveLength(1);
    expect(events[0]?.message.split('\n')).toHaveLength(13);
    expect(events[0]?.at).toBe('T1');
  });

  it('python traceback keeps the final error line', () => {
    const { asm, events, line } = setup();
    asm.push(line('Traceback (most recent call last):'), true);
    asm.push(line('  File "a.py", line 1, in <module>'), true);
    asm.push(line('ValueError: bad value'), true);
    expect(events).toHaveLength(1);
    expect(events[0]?.message.endsWith('ValueError: bad value')).toBe(true);
  });

  it('caused by and more lines continue an event', () => {
    const { asm, events, line } = setup();
    asm.push(line('Exception in thread main'), true);
    asm.push(line('Caused by: java.io.IOException'), true);
    asm.push(line('... 4 more'), true);
    asm.flush();
    expect(events).toHaveLength(1);
    expect(events[0]?.message.split('\n')).toHaveLength(3);
  });

  it('continuation after 300 ms is dropped', () => {
    const { asm, events, line, advance } = setup();
    asm.push(line('Error: boom'), true);
    advance(301);
    asm.push(line('    at late (x.js:1:1)'), true);
    asm.flush();
    expect(events).toEqual([{ at: 'T1', stream: 'stderr', message: 'Error: boom' }]);
  });

  it('continuation without an open event is ignored', () => {
    const { asm, events, line } = setup();
    asm.push(line('    at orphan (x.js:1:1)'), true);
    asm.flush();
    expect(events).toEqual([]);
  });

  it('cuts at 30 lines', () => {
    const { asm, events, line } = setup();
    asm.push(line('Error: boom'), true);
    for (let i = 0; i < 40; i++) asm.push(line(`    at f${String(i)}`), true);
    asm.flush();
    expect(events[0]?.message.split('\n')).toHaveLength(30);
  });

  it('cuts the message at maxChars', () => {
    const { asm, events, line } = setup();
    asm.push(line('E'.repeat(5000)), true);
    asm.flush();
    expect(events[0]?.message).toHaveLength(4096);
  });

  it('a new error closes the previous event and non-errors are ignored', () => {
    const { asm, events, line } = setup();
    asm.push(line('Error: one'), true);
    asm.push(line('Error: two', 'T2'), true);
    asm.push({ at: 'T3', stream: 'stdout', text: 'all good' }, false);
    asm.flush();
    expect(events.map((e) => e.message)).toEqual(['Error: one', 'Error: two']);
  });

  it('tick emits an event once the window has passed', () => {
    const { asm, events, line, advance } = setup();
    asm.push(line('Error: boom'), true);
    asm.tick();
    expect(events).toHaveLength(0);
    advance(301);
    asm.tick();
    expect(events).toHaveLength(1);
  });
});
