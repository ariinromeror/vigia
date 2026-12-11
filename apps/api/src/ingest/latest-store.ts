import type { AppsSnapshot, HostStatus } from '@vigia/shared';

export type LatestKind = 'host' | 'apps';

export interface LatestStore {
  setHost: (status: HostStatus) => void;
  getHost: () => { status: HostStatus; receivedAt: Date } | null;
  setApps: (snapshot: AppsSnapshot) => void;
  getApps: () => { snapshot: AppsSnapshot; receivedAt: Date } | null;
  /** Returns the function that removes the listener. */
  onUpdate: (listener: (kind: LatestKind) => void) => () => void;
}

/** Keeps the newest gatekeeper reports in memory; nothing is persisted here. */
export function createLatestStore(clock: () => number = Date.now): LatestStore {
  let host: { status: HostStatus; receivedAt: Date } | null = null;
  let apps: { snapshot: AppsSnapshot; receivedAt: Date } | null = null;
  const listeners = new Set<(kind: LatestKind) => void>();
  const notify = (kind: LatestKind): void => {
    for (const listener of listeners) listener(kind);
  };

  return {
    setHost(status) {
      host = { status, receivedAt: new Date(clock()) };
      notify('host');
    },
    getHost: () => host,
    setApps(snapshot) {
      apps = { snapshot, receivedAt: new Date(clock()) };
      notify('apps');
    },
    getApps: () => apps,
    onUpdate(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Newest gatekeeper reports; created in buildServer. */
    latest: LatestStore;
  }
}
