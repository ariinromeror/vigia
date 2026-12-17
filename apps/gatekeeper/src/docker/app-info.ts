import { appCardFromLabels, type AppInfo } from '@vigia/shared';
import { isPanelPiece } from './panel-guard.ts';

/** The part of `GET /containers/{name}/json` this module reads. */
export interface InspectResult {
  Name?: string;
  RestartCount?: number;
  Config?: { Image?: string; Labels?: Record<string, string> | null };
  State?: {
    Status?: string;
    Restarting?: boolean;
    StartedAt?: string;
    Health?: { Status?: string };
  };
}

const STATES: readonly AppInfo['state'][] = ['running', 'exited', 'restarting', 'paused', 'created', 'dead'];
const HEALTHS: readonly AppInfo['health'][] = ['healthy', 'unhealthy', 'starting'];
const NEVER_STARTED = '0001-01-01T00:00:00Z';

/** A container in a restart loop is "restarting", even when its last state reads "exited". */
function appState(raw: string, restarting: boolean): AppInfo['state'] {
  if (restarting) return 'restarting';
  return STATES.find((s) => s === raw) ?? 'dead';
}

/** Builds the AppInfo of one container from its inspect answer. cpuPct and memBytes stay null. */
export function appInfoFromInspect(inspect: InspectResult, base?: { name: string; image: string; state: string }): AppInfo {
  const state = inspect.State ?? {};
  const startedAt = state.StartedAt === undefined || state.StartedAt === NEVER_STARTED ? null : state.StartedAt;
  const panel = isPanelPiece(inspect);
  const card = appCardFromLabels(inspect.Config?.Labels);
  return {
    name: base?.name ?? (inspect.Name ?? '').replace(/^\//, ''),
    image: base?.image ?? inspect.Config?.Image ?? '',
    state: appState(base?.state ?? state.Status ?? '', state.Restarting === true),
    health: HEALTHS.find((h) => h === state.Health?.Status) ?? 'none',
    manageable: !panel && inspect.Config?.Labels?.['vigia.manageable'] === 'true',
    restartCount: inspect.RestartCount ?? 0,
    startedAt,
    cpuPct: null,
    memBytes: null,
    // The labels of a panel piece cannot move it out of the panel.
    card: panel ? { ...card, kind: 'panel' } : card,
  };
}
