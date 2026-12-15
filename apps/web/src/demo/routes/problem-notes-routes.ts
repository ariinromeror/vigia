import { NoteInput } from '@vigia/shared';
import { demoExplanation, type DemoLang } from '../data/ai.ts';
import { badRequest, noContent, notFound, ok } from './reply.ts';
import { PROBLEM_NOT_FOUND, findProblem } from './problems-routes.ts';
import type { DemoRoute } from './types.ts';
import type { DemoState } from '../demo-state-types.ts';

const langOf = (value: string | null): DemoLang => (value === 'en' ? 'en' : 'es');

function setHasNote(state: DemoState, id: string, hasNote: boolean): void {
  state.problems = state.problems.map((problem) => (problem.id === id ? { ...problem, hasNote } : problem));
}

/** The private note of a problem, and the AI explanation of it. */
export const PROBLEM_NOTES_ROUTES: DemoRoute[] = [
  {
    method: 'GET',
    pattern: '/api/problems/:id/note',
    handle: ({ state, params }) => {
      if (!findProblem(state, params.id)) return notFound(PROBLEM_NOT_FOUND);
      const note = state.notes.get(params.id ?? '');
      return note ? ok(note) : notFound('NOTE_NOT_FOUND');
    },
  },
  {
    method: 'PUT',
    pattern: '/api/problems/:id/note',
    handle: ({ state, params, body }) => {
      if (!findProblem(state, params.id)) return notFound(PROBLEM_NOT_FOUND);
      const input = NoteInput.safeParse(body);
      if (!input.success) return badRequest('NOTE_INVALID');
      const note = { body: input.data.body, updatedAt: new Date(state.now()).toISOString() };
      state.notes.set(params.id ?? '', note);
      setHasNote(state, params.id ?? '', true);
      return ok(note);
    },
  },
  {
    method: 'DELETE',
    pattern: '/api/problems/:id/note',
    handle: ({ state, params }) => {
      if (!findProblem(state, params.id)) return notFound(PROBLEM_NOT_FOUND);
      state.notes.delete(params.id ?? '');
      setHasNote(state, params.id ?? '', false);
      return noContent();
    },
  },
  {
    method: 'GET',
    pattern: '/api/problems/:id/explanation',
    handle: ({ state, params, query }) =>
      findProblem(state, params.id) ? ok(demoExplanation(params.id ?? '', langOf(query.get('lang')))) : notFound(PROBLEM_NOT_FOUND),
  },
  {
    method: 'POST',
    pattern: '/api/problems/:id/explain',
    handle: ({ state, params, query }) =>
      findProblem(state, params.id) ? ok(demoExplanation(params.id ?? '', langOf(query.get('lang')))) : notFound(PROBLEM_NOT_FOUND),
  },
];
