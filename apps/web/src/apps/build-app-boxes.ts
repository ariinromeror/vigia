import type { AppRow, Tone } from './build-app-rows.ts';

export type BoxKey =
  | { type: 'group'; name: string }
  | { type: 'unclassified' }
  | { type: 'webs' };
export type BoxIcon = 'shield' | 'help' | 'globe' | 'box';
export interface AppBox {
  id: string;
  key: BoxKey;
  icon: BoxIcon;
  /** Worst of its apps; 'none' only when all of them are. */
  tone: Tone;
  memBytes: number | null;
  cpuPct: number | null;
  rows: AppRow[];
}

/** An asleep or stopped app never outweighs a working one (DESIGN.md §14). */
const TONE_WORST_FIRST: Tone[] = ['bad', 'warn', 'ok', 'info', 'none'];
/** The fixed boxes go last, in this order. */
const TYPE_RANK: Record<BoxKey['type'], number> = { group: 0, unclassified: 1, webs: 2 };

/** Only problems move an app or a box up; everything else goes by name. */
const urgency = (tone: Tone) => (tone === 'bad' ? 0 : tone === 'warn' ? 1 : 2);
const title = (key: BoxKey) => (key.type === 'group' ? key.name : '');

function keyOf(row: AppRow): BoxKey {
  if (row.kind === 'render') return { type: 'webs' };
  return row.group === null ? { type: 'unclassified' } : { type: 'group', name: row.group };
}

function iconOf(key: BoxKey, rows: AppRow[]): BoxIcon {
  if (key.type === 'webs') return 'globe';
  if (key.type === 'unclassified') return 'help';
  return rows.some((row) => row.kind === 'container' && row.appKind === 'panel') ? 'shield' : 'box';
}

/** Sum of the known figures; null when no app has one. */
function total(rows: AppRow[], figure: 'memBytes' | 'cpuPct'): number | null {
  const known = rows.flatMap((row) => {
    const value = row.kind === 'container' ? row[figure] : null;
    return value === null ? [] : [value];
  });
  return known.length === 0 ? null : known.reduce((sum, value) => sum + value, 0);
}

function toBox(id: string, key: BoxKey, rows: AppRow[]): AppBox {
  return {
    id,
    key,
    icon: iconOf(key, rows),
    tone: TONE_WORST_FIRST.find((tone) => rows.some((row) => row.tone === tone)) ?? 'none',
    memBytes: total(rows, 'memBytes'),
    cpuPct: total(rows, 'cpuPct'),
    rows: [...rows].sort(
      (a, b) => urgency(a.tone) - urgency(b.tone) || a.displayName.localeCompare(b.displayName),
    ),
  };
}

/** One box per card group, plus "unclassified" and the webs outside the server. */
export function buildAppBoxes(rows: AppRow[]): AppBox[] {
  const grouped = new Map<string, { key: BoxKey; rows: AppRow[] }>();
  for (const row of rows) {
    const key = keyOf(row);
    const id = key.type === 'group' ? `group:${key.name}` : key.type;
    const box = grouped.get(id) ?? { key, rows: [] };
    box.rows.push(row);
    grouped.set(id, box);
  }
  return [...grouped]
    .map(([id, box]) => toBox(id, box.key, box.rows))
    .sort(
      (a, b) =>
        TYPE_RANK[a.key.type] - TYPE_RANK[b.key.type] ||
        urgency(a.tone) - urgency(b.tone) ||
        title(a.key).localeCompare(title(b.key)),
    );
}
