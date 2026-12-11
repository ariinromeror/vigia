import type { AppInfo, CheckStatus, WebCheck } from '@vigia/shared';

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'none';
export type ContainerStatusKey = 'running' | 'restarting' | 'stopped' | 'unhealthy';
export type RenderStatusKey = 'up' | 'asleep' | 'down' | 'unknown';
/** Result of the check watching a container: its status word, or "none" when nothing watches it. */
export type CheckKey = CheckStatus | 'none';

export interface ContainerRow {
  kind: 'container';
  name: string;
  linkName: string;
  image: string;
  statusKey: ContainerStatusKey;
  tone: Tone;
  checkKey: CheckKey;
  cpuPct: number | null;
  memBytes: number | null;
  restartCount: number;
  startedAt: string | null;
}

export interface RenderRow {
  kind: 'render';
  name: string;
  linkName: string;
  url: string;
  statusKey: RenderStatusKey;
  tone: Tone;
}

export type AppRow = ContainerRow | RenderRow;
export type CheckStatuses = Record<string, CheckStatus | null>;

const CONTAINER_TONE: Record<ContainerStatusKey, Tone> = {
  unhealthy: 'bad',
  restarting: 'warn',
  stopped: 'none',
  running: 'ok',
};
const RENDER_TONE: Record<RenderStatusKey, Tone> = {
  down: 'bad',
  unknown: 'none',
  asleep: 'info',
  up: 'ok',
};
const TONE_RANK: Record<Tone, number> = { bad: 0, warn: 1, none: 2, info: 3, ok: 4 };

function containerStatus(app: AppInfo): ContainerStatusKey {
  if (app.state === 'restarting') return 'restarting';
  if (app.state !== 'running') return 'stopped';
  return app.health === 'unhealthy' ? 'unhealthy' : 'running';
}

function containerRow(app: AppInfo, checks: WebCheck[], statuses: CheckStatuses): ContainerRow {
  const statusKey = containerStatus(app);
  const watched = checks.some((check) => check.appName === app.name);
  return {
    kind: 'container',
    name: app.name,
    linkName: app.name,
    image: app.image,
    statusKey,
    tone: CONTAINER_TONE[statusKey],
    checkKey: watched ? (statuses[app.name] ?? 'none') : 'none',
    cpuPct: app.cpuPct,
    memBytes: app.memBytes,
    restartCount: app.restartCount,
    startedAt: app.startedAt,
  };
}

function renderRow(check: WebCheck, statuses: CheckStatuses): RenderRow {
  const linkName = check.appName ?? check.name;
  const statusKey: RenderStatusKey = statuses[linkName] ?? 'unknown';
  return {
    kind: 'render',
    name: check.name,
    linkName,
    url: check.url,
    statusKey,
    tone: RENDER_TONE[statusKey],
  };
}

/** Containers plus one row per Render web check, problems first and then by name. */
export function buildAppRows(
  apps: AppInfo[],
  checks: WebCheck[],
  statuses: CheckStatuses,
): AppRow[] {
  const rows: AppRow[] = [
    ...apps.map((app) => containerRow(app, checks, statuses)),
    ...checks.filter((check) => check.kind === 'render').map((c) => renderRow(c, statuses)),
  ];
  return rows.sort((a, b) => TONE_RANK[a.tone] - TONE_RANK[b.tone] || a.name.localeCompare(b.name));
}

/** Search box: matches the app name or its image (or URL for Render webs), ignoring case. */
export function filterAppRows(rows: AppRow[], query: string): AppRow[] {
  const needle = query.trim().toLowerCase();
  if (needle === '') return rows;
  return rows.filter((row) => {
    const other = row.kind === 'container' ? row.image : row.url;
    return row.name.toLowerCase().includes(needle) || other.toLowerCase().includes(needle);
  });
}
