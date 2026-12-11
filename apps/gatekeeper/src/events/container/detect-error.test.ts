import { describe, expect, it } from 'vitest';
import { detectErrorLine } from './detect-error.ts';

const line = (text: string, stream: 'stdout' | 'stderr' = 'stdout') => ({ at: '2026-05-01T10:00:00Z', stream, text });

describe('detectErrorLine', () => {
  it('pino level 50 is error', () => {
    expect(detectErrorLine(line('{"level":50,"msg":"db down"}'))).toEqual({ isError: true, message: 'db down' });
  });

  it('json level info is not', () => {
    expect(detectErrorLine(line('{"level":"info","msg":"ok"}', 'stderr')).isError).toBe(false);
  });

  it('json text levels and nested error message', () => {
    expect(detectErrorLine(line('{"severity":"CRITICAL","error":{"message":"bad"}}'))).toEqual({ isError: true, message: 'bad' });
    expect(detectErrorLine(line('{"log.level":"fatal","err":{"message":"x"}}'))).toEqual({ isError: true, message: 'x' });
    expect(detectErrorLine(line('{"lvl":30,"message":"fine"}')).isError).toBe(false);
  });

  it('json without level falls back to the stream', () => {
    expect(detectErrorLine(line('{"msg":"hi"}', 'stderr')).isError).toBe(true);
    expect(detectErrorLine(line('{"msg":"hi"}')).isError).toBe(false);
  });

  it('invalid json is treated as text', () => {
    expect(detectErrorLine(line('{broken ERROR x')).isError).toBe(true);
  });

  it('postgres LOG on stderr is not error', () => {
    expect(detectErrorLine(line('2026-05-01 10:00:00 UTC [1] LOG:  checkpoint complete', 'stderr')).isError).toBe(false);
  });

  it('INFO no error is not error', () => {
    expect(detectErrorLine(line('INFO no ERROR here', 'stderr')).isError).toBe(false);
  });

  it('nginx [error] is error', () => {
    expect(detectErrorLine(line('2026/05/01 10:00:00 [error] 29#29: *1 failed')).isError).toBe(true);
  });

  it('level= form is error regardless of case', () => {
    expect(detectErrorLine(line('time=x level=Error msg=boom')).isError).toBe(true);
    expect(detectErrorLine(line('time=x level=warn msg=meh', 'stderr')).isError).toBe(false);
  });

  it('stderr without level is error', () => {
    expect(detectErrorLine(line('boom', 'stderr'))).toEqual({ isError: true, message: 'boom' });
  });

  it('stdout without level is not', () => {
    expect(detectErrorLine(line('hello')).isError).toBe(false);
  });

  it('only the first 80 characters are searched', () => {
    expect(detectErrorLine(line(`${'x'.repeat(90)} ERROR late`)).isError).toBe(false);
  });
});
