import type { DemoReply } from './types.ts';

export const ok = (body: unknown): DemoReply => ({ status: 200, body });
export const created = (body: unknown): DemoReply => ({ status: 201, body });
export const noContent = (): DemoReply => ({ status: 204 });
export const notFound = (error: string): DemoReply => ({ status: 404, body: { error } });
export const badRequest = (error: string): DemoReply => ({ status: 400, body: { error } });

/** A JSON body as a plain object; anything else (no body, a list, text) becomes an empty object. */
export function asRecord(body: unknown): Record<string, unknown> {
  return typeof body === 'object' && body !== null && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : {};
}
