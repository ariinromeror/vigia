import { describe, expect, it } from 'vitest';
import { CheckResult, WebCheck, WebCheckInput } from './checks.ts';

const base = { name: 'Blog', url: 'https://example.com', kind: 'container' as const };

describe('WebCheckInput', () => {
  it('container defaults: 60 s interval, 10 s timeout', () => {
    const r = WebCheckInput.parse(base);
    expect(r.intervalS).toBe(60);
    expect(r.timeoutS).toBe(10);
  });

  it('render defaults: 3600 s interval, 90 s timeout', () => {
    const r = WebCheckInput.parse({ ...base, kind: 'render' });
    expect(r.intervalS).toBe(3600);
    expect(r.timeoutS).toBe(90);
  });

  it('render interval below 600 s is rejected', () => {
    expect(WebCheckInput.safeParse({ ...base, kind: 'render', intervalS: 599 }).success).toBe(false);
    expect(WebCheckInput.safeParse({ ...base, kind: 'render', intervalS: 600 }).success).toBe(true);
  });

  it('container interval outside 30-3600 s is rejected', () => {
    expect(WebCheckInput.safeParse({ ...base, intervalS: 29 }).success).toBe(false);
    expect(WebCheckInput.safeParse({ ...base, intervalS: 3601 }).success).toBe(false);
  });

  it('render interval above 86400 s is rejected', () => {
    expect(WebCheckInput.safeParse({ ...base, kind: 'render', intervalS: 86401 }).success).toBe(false);
  });

  it('ftp url is rejected', () => {
    expect(WebCheckInput.safeParse({ ...base, url: 'ftp://example.com' }).success).toBe(false);
  });

  it('name must be 1-40 characters', () => {
    expect(WebCheckInput.safeParse({ ...base, name: '' }).success).toBe(false);
    expect(WebCheckInput.safeParse({ ...base, name: 'x'.repeat(41) }).success).toBe(false);
  });

  it('timeout must be 1-120 s', () => {
    expect(WebCheckInput.safeParse({ ...base, timeoutS: 0 }).success).toBe(false);
    expect(WebCheckInput.safeParse({ ...base, timeoutS: 121 }).success).toBe(false);
  });
});

describe('CheckResult and WebCheck', () => {
  it('parses a result', () => {
    const r = {
      checkId: '6f1c2f0e-8f3a-4f6e-9d0a-1c2b3d4e5f60',
      at: '2026-12-11T10:00:00.000Z',
      status: 'asleep',
      httpCode: 200,
      durationMs: 40000,
      errorCode: null,
    };
    expect(CheckResult.parse(r)).toEqual(r);
  });

  it('parses a full check row', () => {
    const row = {
      id: '6f1c2f0e-8f3a-4f6e-9d0a-1c2b3d4e5f60',
      name: 'Blog',
      url: 'https://example.com',
      kind: 'render',
      appName: null,
      intervalS: 3600,
      timeoutS: 90,
      enabled: true,
    };
    expect(WebCheck.parse(row)).toEqual(row);
  });
});
