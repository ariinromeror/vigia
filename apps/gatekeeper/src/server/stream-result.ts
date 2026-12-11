const MARK = Symbol('vigia.streamResult');

/** What a handler returns when its answer is a flow of items (sent as ndjson) instead of one value. */
export interface StreamResult {
  readonly [MARK]: true;
  readonly items: AsyncIterable<unknown>;
}

export function streamResult(items: AsyncIterable<unknown>): StreamResult {
  return { [MARK]: true, items };
}

export function isStreamResult(value: unknown): value is StreamResult {
  return typeof value === 'object' && value !== null && (value as Partial<StreamResult>)[MARK] === true;
}
