import fastify from 'fastify';
import { expect, it } from 'vitest';
import { requireSession } from './require-session.ts';
import type { SessionContext } from './sessions.ts';

const SESSION: SessionContext = {
  tokenHash: 'h',
  userId: 'u',
  username: 'arin',
  csrfToken: 'c',
  expiresAt: new Date(0),
  kind: 'password',
  passkeyId: null,
};

function appWith(session: SessionContext | null) {
  const app = fastify();
  app.decorateRequest('session', null);
  app.addHook('onRequest', (request, _reply, done) => {
    request.session = session;
    done();
  });
  app.get('/private', { preHandler: requireSession }, () => ({ ok: true }));
  return app;
}

it('answers 401 AUTH_REQUIRED without a session', async () => {
  const res = await appWith(null).inject({ method: 'GET', url: '/private' });
  expect(res.statusCode).toBe(401);
  expect(res.json()).toStrictEqual({ error: 'AUTH_REQUIRED' });
});

it('lets a request with a session through', async () => {
  const res = await appWith(SESSION).inject({ method: 'GET', url: '/private' });
  expect(res.statusCode).toBe(200);
});
