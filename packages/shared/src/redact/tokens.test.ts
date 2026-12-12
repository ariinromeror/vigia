import { describe, it, expect } from 'vitest';
import { applyRules } from './apply.ts';
import { tokenRules } from './tokens.ts';

const run = (s: string) => applyRules(s, tokenRules);

describe('token rules', () => {
  it('redacts a github token', () => {
    const r = run('push failed with ghp_TESTONLY1234567890abcdefghij');
    expect(r.text).toBe('push failed with [REDACTADO:github-token]');
    expect(r.found).toEqual(['github-token']);
  });
  it('redacts a github fine-grained token', () => {
    expect(run('x github_pat_TESTONLY1234567890_abcdef y').text).toBe(
      'x [REDACTADO:github-token] y',
    );
  });
  it('redacts a groq key', () => {
    expect(run('key gsk_TESTONLY12345678').text).toBe('key [REDACTADO:groq-key]');
  });
  it('redacts an sk- api key', () => {
    expect(run('key sk-ant-TESTONLY1234567890abcd').text).toBe('key [REDACTADO:api-key]');
  });
  it('redacts a jwt', () => {
    // built in parts so secret scanners do not flag this fake token
    const fake = ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiJ0ZXN0In0', 'c2lnbmF0dXJl'].join('.');
    const r = run(`t=${fake}`);
    expect(r.text).toBe('t=[REDACTADO:jwt]');
  });
  it('redacts a bearer token', () => {
    expect(run('sent Bearer abc123TESTONLY456').text).toBe('sent Bearer [REDACTADO:bearer]');
  });
  it('leaves ordinary text alone', () => {
    const r = run('disk is 91% full on /var/lib/docker');
    expect(r).toEqual({ text: 'disk is 91% full on /var/lib/docker', found: [] });
  });
  it('leaves already redacted text alone', () => {
    expect(run('Bearer [REDACTADO:bearer]')).toEqual({
      text: 'Bearer [REDACTADO:bearer]',
      found: [],
    });
  });
});
