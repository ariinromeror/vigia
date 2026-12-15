import { demoBackups } from '../data/backups.ts';
import { ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

/** Backups overview: the demo always tells the healthy story. */
export const BACKUPS_ROUTES: DemoRoute[] = [
  { method: 'GET', pattern: '/api/backups', handle: ({ state }) => ok(demoBackups('healthy', state.now())) },
];
