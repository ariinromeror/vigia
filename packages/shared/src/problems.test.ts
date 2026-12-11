import { describe, expect, it } from 'vitest';
import { NoteInput, ProblemListQuery } from './problems.ts';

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
});
