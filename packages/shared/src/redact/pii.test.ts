import { describe, it, expect } from 'vitest';
import { applyRules } from './apply.ts';
import { piiRules } from './pii.ts';

const run = (s: string) => applyRules(s, piiRules);

describe('pii rules', () => {
  it('redacts an email', () => {
    expect(run('login by ana.lopez+x@example.com failed').text).toBe(
      'login by [REDACTADO:email] failed',
    );
  });
  it('redacts an ipv4 address', () => {
    expect(run('from 192.168.1.140 port 22').text).toBe('from [REDACTADO:ip] port 22');
  });
  it('redacts ipv6 addresses', () => {
    expect(run('from fe80::1 and ::1 and 2001:db8:0:0:0:0:0:1').text).toBe(
      'from [REDACTADO:ip] and [REDACTADO:ip] and [REDACTADO:ip]',
    );
  });
  it('does not take a time or a version for an ip', () => {
    expect(run('at 12:30:45 node 26.13.1').found).toEqual([]);
  });
  it('redacts the path of an env file', () => {
    expect(run('read /opt/vigia/.env and .env.local').text).toBe(
      'read [REDACTADO:env-path] and [REDACTADO:env-path]',
    );
  });
  it('does not touch process.env', () => {
    expect(run('process.env is undefined').found).toEqual([]);
  });
});
