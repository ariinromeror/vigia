import type { FastifyInstance } from 'fastify';

export interface RouteLine {
  method: string;
  url: string;
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Every route the server registered (without HEAD), so a test can sweep them all. */
    routeList: RouteLine[];
  }
}

/** Call before any route is registered: it notes each one as it appears. */
export function collectRoutes(app: FastifyInstance): void {
  const list: RouteLine[] = [];
  app.decorate('routeList', list);
  app.addHook('onRoute', (route) => {
    for (const method of [route.method].flat()) {
      if (method !== 'HEAD') list.push({ method, url: route.url });
    }
  });
}
