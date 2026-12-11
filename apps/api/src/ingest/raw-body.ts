import type { FastifyInstance } from 'fastify';

declare module 'fastify' {
  interface FastifyRequest {
    /** Exact JSON text received; the signature covers its hash. Only set on ingest routes. */
    rawBody: string;
  }
}

/**
 * JSON parser for the ingest scope. It keeps the raw text for the signature check and never
 * fails on bad JSON: the body becomes undefined, so an unsigned caller gets 401, not a parse error.
 */
export function registerRawBody(app: FastifyInstance): void {
  app.decorateRequest('rawBody', '');
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (request, body, done) => {
    request.rawBody = typeof body === 'string' ? body : body.toString('utf8');
    try {
      done(null, JSON.parse(request.rawBody));
    } catch {
      done(null, undefined);
    }
  });
}
