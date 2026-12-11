import type { LogLine } from '@vigia/shared';

const ERROR_WORDS = new Set(['error', 'err', 'fatal', 'critical', 'crit', 'panic', 'emerg', 'alert', 'severe']);
const LEVEL_KEYS = ['level', 'severity', 'lvl', 'log.level'];
const MESSAGE_PATHS = [['msg'], ['message'], ['error', 'message'], ['err', 'message']];
const SEARCH_CHARS = 80;
const NUMERIC_ERROR_LEVEL = 50;

const BARE = /\b(ERROR|ERR|FATAL|CRITICAL|CRIT|PANIC|EMERG|ALERT|SEVERE|INFO|DEBUG|TRACE|WARN|WARNING|NOTICE|LOG|STATEMENT|DETAIL|HINT)\b/;
const WRAPPED = /(?:\[|level=)\s*(error|err|fatal|critical|crit|panic|emerg|alert|severe|info|debug|trace|warn|warning|notice|log)\b/i;

export interface Detection {
  isError: boolean;
  message: string;
}

function pick(obj: Record<string, unknown>, path: string[]): string | undefined {
  let cur: unknown = obj;
  for (const key of path) {
    if (typeof cur !== 'object' || cur === null) return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return typeof cur === 'string' && cur !== '' ? cur : undefined;
}

function levelIsError(value: unknown): boolean | undefined {
  if (typeof value === 'number') return value >= NUMERIC_ERROR_LEVEL;
  if (typeof value === 'string') return ERROR_WORDS.has(value.toLowerCase());
  return undefined;
}

function detectJson(obj: Record<string, unknown>, line: LogLine): Detection {
  const message = MESSAGE_PATHS.map((p) => pick(obj, p)).find((m) => m !== undefined) ?? line.text;
  for (const key of LEVEL_KEYS) {
    const verdict = levelIsError(obj[key]);
    if (verdict !== undefined) return { isError: verdict, message };
  }
  return { isError: line.stream === 'stderr', message };
}

function detectText(line: LogLine): Detection {
  const head = line.text.slice(0, SEARCH_CHARS);
  const bare = BARE.exec(head);
  const wrapped = WRAPPED.exec(head);
  const message = line.text.trim();
  if (bare === null && wrapped === null) return { isError: line.stream === 'stderr', message };
  // The first level token on the line decides, so "INFO no ERROR" stays an info line.
  const useBare = bare !== null && (wrapped === null || bare.index < wrapped.index);
  const word = (useBare ? bare[1] : wrapped?.[1]) ?? '';
  return { isError: ERROR_WORDS.has(word.toLowerCase()), message };
}

/** Decides whether one log line is an error and what its message is. */
export function detectErrorLine(line: LogLine): Detection {
  if (line.text.trimStart().startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(line.text);
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        return detectJson(parsed as Record<string, unknown>, line);
      }
    } catch {
      // Not JSON after all: judged as plain text below.
    }
  }
  return detectText(line);
}
