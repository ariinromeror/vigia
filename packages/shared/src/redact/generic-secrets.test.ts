import { describe, it, expect } from 'vitest';
import { applyRules } from './apply.ts';
import { keyValueRules, longTokenRules } from './generic-secrets.ts';

const kv = (s: string) => applyRules(s, keyValueRules);
const long = (s: string) => applyRules(s, longTokenRules);

describe('generic secret rules', () => {
  it('redacts a password in key=value', () => {
    expect(kv('DB_PASSWORD=TESTONLY retry').text).toBe('DB_PASSWORD=[REDACTADO:password] retry');
  });
  it('redacts secret and token names with a colon', () => {
    expect(kv('jwt_secret: "TESTONLY"').text).toBe('jwt_secret: "[REDACTADO:password]"');
  });
  it('redacts api_key in a query string', () => {
    expect(kv('GET /x?api_key=TESTONLY&a=1').text).toBe('GET /x?api_key=[REDACTADO:password]&a=1');
  });
  it('leaves normal key=value alone', () => {
    expect(kv('retries=3 host=db').found).toEqual([]);
  });
  // built in parts so secret scanners do not flag this fake key
  const begin = '-----BEGIN';
  const end = '-----END';
  it('multi-line key is redacted', () => {
    const pem = `before\n${begin} RSA PRIVATE KEY-----\nMIIabc\ndef==\n${end} RSA PRIVATE KEY-----\nafter`;
    const r = kv(pem);
    expect(r.text).toBe('before\n[REDACTADO:private-key]\nafter');
    expect(r.found).toEqual(['private-key']);
  });
  it('a truncated multi-line key is cut to the end', () => {
    expect(kv(`x\n${begin} PRIVATE KEY-----\nMIIabc`).text).toBe('x\n[REDACTADO:private-key]');
  });
  it('redacts a long hex string', () => {
    expect(long('id ' + 'a1b2c3d4'.repeat(4)).text).toBe('id [REDACTADO:hex]');
  });
  it('unclassifiable long token is cut', () => {
    const t = 'Zk9aQm1xTESTONLY0123456789abcdefGHIJKLMNopq';
    expect(long(`value ${t} end`).text).toBe('value [REDACTADO:long-token] end');
  });
  it('keeps long paths and words without digits', () => {
    const s = '/var/lib/docker/overlay2/some/very/long/path/that/goes/on/and/on';
    expect(long(s).found).toEqual([]);
  });
  it('leaves already redacted text alone', () => {
    expect(kv('password=[REDACTADO:password]')).toEqual({
      text: 'password=[REDACTADO:password]',
      found: [],
    });
  });
});
