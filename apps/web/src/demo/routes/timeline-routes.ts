import { TimelineQuery } from '@vigia/shared';
import { demoTimeline } from '../data/timeline.ts';
import { badRequest, ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

/** The timeline with the same filters the screen sends: from, kind (repeated), app and q. */
export const TIMELINE_ROUTES: DemoRoute[] = [
  {
    method: 'GET',
    pattern: '/api/timeline',
    handle: ({ state, query }) => {
      const kinds = query.getAll('kind');
      const parsed = TimelineQuery.safeParse({
        from: query.get('from') ?? undefined,
        kind: kinds.length > 0 ? kinds : undefined,
        app: query.get('app') ?? undefined,
        q: query.get('q') ?? undefined,
      });
      if (!parsed.success) return badRequest('TIMELINE_INVALID');
      const { from, kind, app, q } = parsed.data;
      const text = (q ?? '').toLowerCase();
      const events = demoTimeline(state.now(), state.lang()).filter(
        (event) =>
          (!from || Date.parse(event.at) >= Date.parse(from)) &&
          (!kind || kind.includes(event.kind)) &&
          (!app || event.app === app) &&
          (text === '' || `${event.subject ?? ''} ${event.app ?? ''} ${event.kind}`.toLowerCase().includes(text)),
      );
      return ok({ events, truncated: false });
    },
  },
];
