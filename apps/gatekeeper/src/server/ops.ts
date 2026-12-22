import { AppActionBody, GetAppMetricsBody, GetHostStatusBody, ListAppsBody, OpName, ReadLogsBody, StreamLogsBody, SystemOpBody } from '@vigia/shared';

/** What an op needs from its Zod body schema. */
export interface BodySchema {
  safeParse(value: unknown): { success: boolean; data?: unknown };
}

/** `ctx.signal` aborts when the client goes away; handlers that do not stream can ignore it. */
export type OpHandler = (body: unknown, ctx?: { signal: AbortSignal }) => Promise<unknown>;
export type OpHandlers = Partial<Record<OpName, OpHandler>>;

// Body schema per op.
const BODY_SCHEMAS: Partial<Record<OpName, BodySchema>> = {
  getHostStatus: GetHostStatusBody,
  listApps: ListAppsBody,
  getAppMetrics: GetAppMetricsBody,
  restartApp: AppActionBody,
  stopApp: AppActionBody,
  startApp: AppActionBody,
  streamLogs: StreamLogsBody,
  readLogs: ReadLogsBody,
  runBackupNow: SystemOpBody,
  planFreeSpace: SystemOpBody,
  freeSpace: SystemOpBody,
};

export function parseOpName(raw: string): OpName | null {
  const parsed = OpName.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** The op is usable only when it has both a body schema and a handler. */
export function resolveOp(name: OpName, handlers: OpHandlers): { schema: BodySchema; handler: OpHandler } | null {
  const schema = BODY_SCHEMAS[name];
  const handler = handlers[name];
  return schema === undefined || handler === undefined ? null : { schema, handler };
}

export type ParsedBody = { ok: true; body: unknown } | { ok: false; message: string };

/** Parses the raw body as JSON (empty means {}) and validates it with the op's Zod schema. */
export function parseOpBody(name: OpName, raw: string): ParsedBody {
  const schema = BODY_SCHEMAS[name];
  if (schema === undefined) return { ok: false, message: 'this op takes no body yet' };
  let json: unknown;
  try {
    json = raw === '' ? {} : JSON.parse(raw);
  } catch {
    return { ok: false, message: 'body is not valid JSON' };
  }
  const result = schema.safeParse(json);
  return result.success ? { ok: true, body: result.data } : { ok: false, message: 'body does not match the op schema' };
}
