import { describe, expect, it } from 'vitest';
import { classifyResult, uptimePct } from './checks-classify.ts';

const ok = { httpCode: 200, durationMs: 300, timedOut: false, error: null };

describe('classifyResult', () => {
  it('render 200 after 40 s is asleep', () => {
    expect(classifyResult('render', { ...ok, durationMs: 40000 })).toBe('asleep');
  });
  it('render 200 in 300 ms is up', () => {
    expect(classifyResult('render', ok)).toBe('up');
  });
  it('render timeout is down', () => {
    expect(classifyResult('render', { httpCode: null, durationMs: 90000, timedOut: true, error: null })).toBe('down');
  });
  it('render 503 is down', () => {
    expect(classifyResult('render', { ...ok, httpCode: 503, durationMs: 40000 })).toBe('down');
  });
  it('container 200 after 40 s is up', () => {
    expect(classifyResult('container', { ...ok, durationMs: 40000 })).toBe('up');
  });
  it('network error is down', () => {
    expect(classifyResult('container', { httpCode: null, durationMs: 5, timedOut: false, error: 'ECONNREFUSED' })).toBe('down');
  });
});

describe('uptimePct', () => {
  const from = new Date('2026-12-11T00:00:00Z');
  const to = new Date('2026-12-12T00:00:00Z');
  const at = (h: number) => new Date(Date.UTC(2026, 11, 11, h));

  it('asleep counts as up', () => {
    const r = [
      { at: at(1), status: 'up' as const },
      { at: at(2), status: 'asleep' as const },
      { at: at(3), status: 'down' as const },
      { at: at(4), status: 'up' as const },
    ];
    expect(uptimePct(r, from, to)).toBe(75);
  });
  it('no data is null', () => {
    expect(uptimePct([], from, to)).toBeNull();
    expect(uptimePct([{ at: to, status: 'up' }], from, to)).toBeNull();
  });
});
