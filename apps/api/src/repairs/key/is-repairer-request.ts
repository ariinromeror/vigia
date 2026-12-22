import { REPAIRER_PREFIX } from '@vigia/shared';
import type { FastifyRequest } from 'fastify';

/**
 * True when the request is for the repairer door. Three looks, because the router decodes the path
 * (`/api/%72epairer/…` reaches the same route as `/api/repairer/…`) and a check on the raw text alone is
 * not enough: the raw path, the decoded path, and the route the router matched. A path that cannot be
 * decoded counts as the door too: the strictest answer.
 */
export function isRepairerRequest(request: Pick<FastifyRequest, 'url' | 'routeOptions'>): boolean {
  if ((request.routeOptions.url ?? '').startsWith(REPAIRER_PREFIX)) return true;
  const raw = request.url.split('?')[0] ?? '';
  if (raw.startsWith(REPAIRER_PREFIX)) return true;
  try {
    return decodeURIComponent(raw).startsWith(REPAIRER_PREFIX);
  } catch {
    return true;
  }
}
