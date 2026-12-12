import { describe, it, expect } from 'vitest';
import { applyRules } from './apply.ts';
import { headerRules } from './headers.ts';

const run = (s: string) => applyRules(s, headerRules);

describe('header rules', () => {
  it('redacts the Authorization header value', () => {
    const r = run('Authorization: Bearer abc.def.ghi');
    expect(r.text).toBe('Authorization: [REDACTADO:auth-header]');
    expect(r.found).toEqual(['auth-header']);
  });
  it('redacts a Cookie header, keeping the name', () => {
    expect(run('cookie: sid=abc; theme=dark').text).toBe('cookie: [REDACTADO:cookie-header]');
  });
  it('redacts Set-Cookie', () => {
    expect(run('Set-Cookie: sid=abc; Path=/').text).toBe('Set-Cookie: [REDACTADO:cookie-header]');
  });
  it('redacts a header inside json', () => {
    expect(run('{"Authorization": "Basic dXNlcjpwdw=="}').text).toBe(
      '{"Authorization": "[REDACTADO:auth-header]"}',
    );
  });
  it('redacts x-api-key', () => {
    expect(run('x-api-key: TESTONLY').text).toBe('x-api-key: [REDACTADO:auth-header]');
  });
  it('leaves already redacted text alone', () => {
    expect(run('Authorization: [REDACTADO:auth-header]')).toEqual({
      text: 'Authorization: [REDACTADO:auth-header]',
      found: [],
    });
  });
});
