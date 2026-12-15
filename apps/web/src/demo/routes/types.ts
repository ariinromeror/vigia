import type { DemoState } from '../demo-state-types.ts';

export interface DemoReply {
  status: number;
  body?: unknown;
}

export interface DemoRouteContext {
  state: DemoState;
  /** Values of the `:name` parts of the pattern, already decoded. */
  params: Record<string, string>;
  query: URLSearchParams;
  /** The parsed JSON body, or undefined when the request had none. */
  body: unknown;
}

export interface DemoRoute {
  method: string;
  /** Like '/api/problems/:id'. */
  pattern: string;
  handle: (context: DemoRouteContext) => DemoReply;
}
