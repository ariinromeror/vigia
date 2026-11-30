import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { Db } from './db/client.ts';

export function registerHealth(app: FastifyInstance, db: Db): void {
  app.get('/api/health', async (_request, reply) => {
    try {
      await db.execute(sql`select 1`);
      return await reply.code(200).send({ status: 'ok' });
    } catch {
      return reply.code(503).send({ status: 'error' });
    }
  });
}
