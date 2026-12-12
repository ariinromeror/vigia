const MAX_LEN = 512;

const LEADING_TIME =
  /^\s*\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?\s*/;
const LEADING_LEVEL =
  /^\s*[[(]?(?:ERROR|ERR|FATAL|CRITICAL|CRIT|PANIC|EMERG|ALERT|SEVERE|WARN(?:ING)?|INFO)[\])]?:?\s+/i;
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const ISO_TIME =
  /\b\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?/g;
const CLOCK_TIME = /\b\d{1,2}:\d{2}:\d{2}(?:[.,]\d+)?\b/g;
const IPV4 = /\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?/g;
const IPV6 = /\[[0-9a-f:]+\](?::\d+)?|\b(?:[0-9a-f]{1,4}:){2,7}[0-9a-f]{1,4}\b/gi;
const URL_QUERY = /(https?:\/\/[^\s?]+)\?\S*/g;
const PATH_SEGMENT = /\/[^\s/?"'<>]*\d[^\s/?"'<>]*/g;
const HEX = /\b(?:0x[0-9a-f]+|[0-9a-f]{8,})\b/gi;
const WORD = /\b[a-z0-9]{6,}\b/gi;
const NUMBER = /\d+(?:\.\d+)?/g;

function maskMixedWord(word: string): string {
  return /[a-z]/i.test(word) && /\d/.test(word) ? '<id>' : word;
}

/** Turns an error text into a stable shape: ids, times, IPs and numbers become placeholders. */
export function normalizeMessage(text: string): string {
  return text
    .replace(LEADING_TIME, '')
    .replace(LEADING_LEVEL, '')
    .replace(UUID, '<uuid>')
    .replace(ISO_TIME, '<time>')
    .replace(CLOCK_TIME, '<time>')
    .replace(IPV6, '<ip>')
    .replace(IPV4, '<ip>')
    .replace(URL_QUERY, '$1?<q>')
    .replace(PATH_SEGMENT, '/<x>')
    .replace(HEX, '<hex>')
    .replace(WORD, maskMixedWord)
    .replace(NUMBER, '<n>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_LEN);
}
