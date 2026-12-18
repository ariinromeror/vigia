import { describe, expect, it } from 'vitest';
import { NoteInput, ProblemListQuery, ProblemSummary, scopeOf } from './problems.ts';

describe('NoteInput', () => {
  it('note body of only spaces is invalid', () => {
    expect(NoteInput.safeParse({ body: '    ' }).success).toBe(false);
  });
  it('trims and accepts a normal note', () => {
    expect(NoteInput.parse({ body: '  hola ' }).body).toBe('hola');
  });
  it('rejects a note over 4000 chars', () => {
    expect(NoteInput.safeParse({ body: 'x'.repeat(4001) }).success).toBe(false);
  });
});

describe('ProblemListQuery', () => {
  it('list query page defaults to 1', () => {
    expect(ProblemListQuery.parse({}).page).toBe(1);
  });
  it('coerces page from a query string', () => {
    expect(ProblemListQuery.parse({ page: '3' }).page).toBe(3);
  });
  it('asks for real problems by default', () => {
    expect(ProblemListQuery.parse({}).scope).toBe('real');
  });
  it('rejects an unknown scope', () => {
    expect(ProblemListQuery.safeParse({ scope: 'x' }).success).toBe(false);
  });
});

describe('scopeOf', () => {
  it.each([
    [false, null, false, 'real'],
    [false, null, true, 'startup'],
    [false, 'r1', false, 'muted'],
    [false, 'r1', true, 'muted'],
    [true, null, false, 'test'],
    [true, null, true, 'test'],
    [true, 'r1', false, 'test'],
    [true, 'r1', true, 'test'],
  ])('isTest %s, mutedBy %s, startupOnly %s is %s', (isTest, mutedBy, startupOnly, scope) => {
    expect(scopeOf({ isTest, mutedBy, startupOnly })).toBe(scope);
  });
});

describe('ProblemSummary', () => {
  it('without a scope is real', () => {
    const summary = ProblemSummary.parse({
      id: '00000000-0000-4000-8000-000000000000',
      source: 'container',
      kind: 'app-error',
      title: 't',
      subject: null,
      apps: [],
      status: 'open',
      count: 1,
      firstSeen: '2026-12-01T00:00:00.000Z',
      lastSeen: '2026-12-01T00:00:00.000Z',
    });
    expect(summary.scope).toBe('real');
  });
});
