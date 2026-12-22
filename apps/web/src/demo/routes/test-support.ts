import type { DemoLang } from '../data/lang.ts';
import { createDemoFetch } from '../demo-fetch.ts';
import { createDemoState } from '../demo-state.ts';

export const TEST_NOW = Date.UTC(2026, 11, 14, 10, 7, 13);

/** A demo world plus a `call` that goes through the real route list, as the web would. */
export function demoWorld(language: DemoLang = 'es') {
  const state = createDemoState(() => TEST_NOW, language);
  const run = createDemoFetch(state);
  async function call(method: string, path: string, body?: unknown) {
    const init: RequestInit = { method, ...(body !== undefined && { body: JSON.stringify(body) }) };
    const response = await run(path, init);
    const text = await response.text();
    return { status: response.status, body: text === '' ? undefined : (JSON.parse(text) as unknown) };
  }
  return { state, call };
}
