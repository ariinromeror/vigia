import { demoVisit } from '../data/visit.ts';
import { ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

/** The visit call: the demo person has always just come back, so there is always a summary. */
export const VISIT_ROUTES: DemoRoute[] = [
  { method: 'POST', pattern: '/api/visit', handle: ({ state }) => ok({ recap: demoVisit(state.now()) }) },
];
