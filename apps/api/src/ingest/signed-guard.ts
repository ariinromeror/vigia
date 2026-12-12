import type { FastifyReply, FastifyRequest } from 'fastify';
import { verifyRequest } from '@vigia/shared/signing';
import type { NonceStore } from '@vigia/shared/signing';
import { IngestError, sendIngestError } from './errors.ts';

export interface SignedGuardDeps {
  secret: Buffer;
  gatekeeperIp: string;
  nonceStore: NonceStore;
  now: () => number;
}

function stringHeaders(request: FastifyRequest): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [name, value] of Object.entries(request.headers)) {
    out[name] = typeof value === 'string' ? value : undefined;
  }
  return out;
}

/** preHandler: only the gatekeeper IP, with a fresh valid signature over method, path and body. */
export function signedGuard(deps: SignedGuardDeps, audience: 'api') {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    if (request.ip !== deps.gatekeeperIp) {
      await sendIngestError(
        reply,
        new IngestError('INGEST_SOURCE', 'request is not from the gatekeeper'),
      );
      return;
    }
    const result = verifyRequest(
      deps.secret,
      {
        audience,
        method: request.method,
        path: request.url.split('?')[0] ?? request.url,
        body: request.rawBody,
        headers: stringHeaders(request),
      },
      deps.nonceStore,
      deps.now,
    );
    if (!result.ok) {
      await sendIngestError(
        reply,
        new IngestError('INGEST_SIGNATURE', 'signature check failed', result.reason),
      );
    }
  };
}
