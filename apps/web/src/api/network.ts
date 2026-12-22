/** Everything the web app uses to talk to the outside: the one door to the network. */
export interface Network {
  fetch: (path: string, init: RequestInit) => Promise<Response>;
  WebSocket: typeof WebSocket;
  serviceWorker: ServiceWorkerContainer | null;
  /** True only in the public demo: nothing may open, copy or save for real. */
  demo?: boolean;
}

// Getters read the browser globals on every use, so tests (and the browser) can change them later.
const browserNetwork: Network = {
  get fetch(): Network['fetch'] {
    return (path, init) => globalThis.fetch(path, init);
  },
  get WebSocket() {
    return globalThis.WebSocket;
  },
  get serviceWorker() {
    return 'serviceWorker' in navigator ? navigator.serviceWorker : null;
  },
};

let current: Network = browserNetwork;

export function getNetwork(): Network {
  return current;
}

/** Only the demo entry calls this, before the app is drawn. */
export function setNetwork(next: Network): void {
  current = next;
}

/** The public demo opens and copies nothing for real. */
export function isDemo(): boolean {
  return current.demo === true;
}
