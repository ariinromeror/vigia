import { describe, it, expect } from 'vitest';
import { applyRules } from './apply.ts';
import { connectionStringRules } from './connection-strings.ts';

const run = (s: string) => applyRules(s, connectionStringRules);

describe('connection string rules', () => {
  it('hides the password of a postgres url', () => {
    const r = run('connect postgres://vigia:TESTONLY@db:5432/vigia failed');
    expect(r.text).toBe(
      'connect postgres://vigia:[REDACTADO:connection-string]@db:5432/vigia failed',
    );
    expect(r.found).toEqual(['connection-string']);
  });
  it('hides a password with no user (redis)', () => {
    expect(run('redis://:TESTONLY@cache:6379').text).toBe(
      'redis://:[REDACTADO:connection-string]@cache:6379',
    );
  });
  it('leaves urls without a password alone', () => {
    expect(run('GET https://example.com/a@b').found).toEqual([]);
  });
  it('leaves already redacted text alone', () => {
    expect(run('postgres://u:[REDACTADO:connection-string]@db/x')).toEqual({
      text: 'postgres://u:[REDACTADO:connection-string]@db/x',
      found: [],
    });
  });
});
