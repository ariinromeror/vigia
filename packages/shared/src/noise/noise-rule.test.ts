import { describe, expect, it } from 'vitest';
import { NoiseApproveInput, NoiseRuleInput, ruleMatches } from './noise-rule.ts';
import type { MatchableEvent } from './never-mute.ts';

const input = (over: Record<string, unknown> = {}) => ({
  source: 'container',
  subject: 'caddy',
  pattern: 'Interface "*" not found.',
  reason: 'Leftover network ports of stopped containers.',
  ...over,
});

const event = (over: Partial<MatchableEvent> = {}): MatchableEvent => ({
  source: 'container',
  kind: 'app-error',
  app: 'caddy',
  unit: null,
  message: 'Interface "veth1" not found.',
  ...over,
});

describe('NoiseRuleInput', () => {
  it('accepts quotes and stars', () => {
    expect(NoiseRuleInput.safeParse(input()).success).toBe(true);
  });

  it('trims the text', () => {
    expect(NoiseRuleInput.parse(input({ subject: '  caddy  ' })).subject).toBe('caddy');
  });

  it('rejects a pattern of 201 characters and accepts 200', () => {
    expect(NoiseRuleInput.safeParse(input({ pattern: 'a'.repeat(200) })).success).toBe(true);
    expect(NoiseRuleInput.safeParse(input({ pattern: 'a'.repeat(201) })).success).toBe(false);
  });

  it('rejects an empty reason, an empty subject and a bad source', () => {
    expect(NoiseRuleInput.safeParse(input({ reason: '   ' })).success).toBe(false);
    expect(NoiseRuleInput.safeParse(input({ subject: '' })).success).toBe(false);
    expect(NoiseRuleInput.safeParse(input({ source: 'docker' })).success).toBe(false);
  });

  it('rejects line breaks and control characters', () => {
    expect(NoiseRuleInput.safeParse(input({ pattern: 'a\nb' })).success).toBe(false);
    expect(NoiseRuleInput.safeParse(input({ reason: 'a\tb' })).success).toBe(false);
  });

  it('rejects an extra field', () => {
    expect(NoiseRuleInput.safeParse(input({ extra: 1 })).success).toBe(false);
  });
});

describe('NoiseApproveInput', () => {
  const id = '3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b';

  it('needs ids and a six-digit code', () => {
    expect(NoiseApproveInput.safeParse({ ids: [id], code: '123456' }).success).toBe(true);
    expect(NoiseApproveInput.safeParse({ ids: [], code: '123456' }).success).toBe(false);
    expect(NoiseApproveInput.safeParse({ ids: [id], code: '12345' }).success).toBe(false);
  });

  it('accepts at most 50 ids', () => {
    expect(NoiseApproveInput.safeParse({ ids: Array(51).fill(id), code: '123456' }).success).toBe(false);
  });
});

describe('ruleMatches', () => {
  const rule = { source: 'container', subject: 'caddy', pattern: 'Interface "*" not found.' } as const;

  it('compares the app for containers', () => {
    expect(ruleMatches(rule, event())).toBe(true);
    expect(ruleMatches(rule, event({ app: 'other' }))).toBe(false);
  });

  it('compares the unit for the journal', () => {
    const journalRule = { source: 'journal', subject: 'systemd-networkd', pattern: '*' } as const;
    const journal = event({ source: 'journal', app: null, unit: 'systemd-networkd' });
    expect(ruleMatches(journalRule, journal)).toBe(true);
    expect(ruleMatches(journalRule, { ...journal, unit: 'other' })).toBe(false);
  });

  it('does not use the app of a journal event nor the unit of a container event', () => {
    expect(ruleMatches(rule, event({ source: 'journal', app: 'caddy' }))).toBe(false);
    const journalRule = { source: 'journal', subject: 'u', pattern: '*' } as const;
    expect(ruleMatches(journalRule, event({ source: 'container', unit: 'u', app: null }))).toBe(false);
  });

  it('never matches another source', () => {
    const odd = { ...rule, source: 'syslog' } as unknown as typeof rule;
    expect(ruleMatches(odd, event({ source: 'syslog' } as unknown as Partial<MatchableEvent>))).toBe(false);
  });

  it('matches the whole headline, not a part', () => {
    expect(ruleMatches(rule, event({ message: 'Interface "x" not found. extra' }))).toBe(false);
  });

  it('uses the headline: the last line of a Python traceback', () => {
    const message = 'Traceback (most recent call last):\n  File "a.py", line 1\nValueError: bad value';
    const pythonRule = { source: 'container', subject: 'caddy', pattern: 'ValueError: *' } as const;
    expect(ruleMatches(pythonRule, event({ message }))).toBe(true);
  });

  it('uses only the first line otherwise', () => {
    expect(ruleMatches(rule, event({ message: 'Interface "x" not found.\nsecond line' }))).toBe(true);
  });

  it('needs a null-free subject: an event without app never matches a container rule', () => {
    expect(ruleMatches(rule, event({ app: null }))).toBe(false);
  });
});
