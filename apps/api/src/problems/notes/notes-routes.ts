import { NoteInput } from '@vigia/shared';
import type { Db } from '@vigia/db';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireSession } from '../../auth/require-session.ts';
import { getProblem } from '../problems-query.ts';
import { readNote, removeNote, writeNote } from './note-store.ts';

export interface NotesRoutesDeps {
  db: Db;
  serverId: string;
  clock: () => number;
}

const isUuid = (id: string) => z.uuid().safeParse(id).success;
const problemNotFound = { error: 'PROBLEM_NOT_FOUND' };
const noteNotFound = { error: 'NOTE_NOT_FOUND' };

/** /api/problems/:id/note: the only routes that ever return a note's text. */
export function registerNotesRoutes(app: FastifyInstance, deps: NotesRoutesDeps): void {
  const { db, serverId } = deps;
  const exists = async (id: string) => isUuid(id) && (await getProblem(db, serverId, id)) !== null;

  app.get('/api/problems/:id/note', { preHandler: requireSession }, async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!(await exists(id))) return reply.code(404).send(problemNotFound);
    const note = await readNote(db, id);
    if (!note) return reply.code(404).send(noteNotFound);
    return reply.code(200).send(note);
  });

  app.put('/api/problems/:id/note', { preHandler: requireSession }, async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!(await exists(id))) return reply.code(404).send(problemNotFound);
    const body = NoteInput.safeParse(request.body);
    if (!body.success) return reply.code(400).send({ error: 'NOTE_INVALID' });
    return reply.code(200).send(await writeNote(db, id, body.data.body, new Date(deps.clock())));
  });

  app.delete('/api/problems/:id/note', { preHandler: requireSession }, async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!(await exists(id))) return reply.code(404).send(problemNotFound);
    if (!(await removeNote(db, id))) return reply.code(404).send(noteNotFound);
    return reply.code(204).send();
  });
}
