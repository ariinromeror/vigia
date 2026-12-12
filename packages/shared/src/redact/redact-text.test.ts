import { describe, it, expect } from 'vitest';
import { redactSecrets } from './redact-text.ts';

describe('redactSecrets', () => {
  it('redacts several kinds in one text and lists each kind once', () => {
    const r = redactSecrets(
      'user bob@example.com from 10.0.0.5 used ghp_TESTONLY1234567890abcdefghij then 10.0.0.6',
    );
    expect(r.text).toBe(
      'user [REDACTADO:email] from [REDACTADO:ip] used [REDACTADO:github-token] then [REDACTADO:ip]',
    );
    expect(r.found).toEqual(['github-token', 'email', 'ip']);
  });
  it('a header wins over a token inside it', () => {
    expect(redactSecrets('Authorization: Bearer ghp_TESTONLY1234567890abcdefghij').text).toBe(
      'Authorization: [REDACTADO:auth-header]',
    );
  });
  it('a connection string with an email-like host keeps no password', () => {
    const r = redactSecrets('postgres://u:TESTONLY@db.example.com/x');
    expect(r.text).not.toContain('TESTONLY');
  });
  it('idempotent on already redacted text', () => {
    const once = redactSecrets('DB_PASSWORD=TESTONLY from 10.0.0.5 Bearer abcdefTESTONLY99');
    const twice = redactSecrets(once.text);
    expect(twice.text).toBe(once.text);
    expect(twice.found).toEqual([]);
  });
  it('plain text passes unchanged', () => {
    expect(redactSecrets('container web exited with code 137')).toEqual({
      text: 'container web exited with code 137',
      found: [],
    });
  });
  it('empty text is fine', () => {
    expect(redactSecrets('')).toEqual({ text: '', found: [] });
  });
});
