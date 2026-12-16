import { PANEL_PROJECT, PANEL_SERVICES, isPanelContainer } from '@vigia/shared';
import type { InspectResult } from './app-info.ts';

/** True when the inspected container is a piece of the panel: by its Compose labels, or by its real name without them. */
export function isPanelPiece(inspect: InspectResult): boolean {
  const labels = inspect.Config?.Labels ?? {};
  const project = labels['com.docker.compose.project'];
  // Somebody else's `caddy` is an ordinary app: treating it as ours would silence its alerts.
  if (project !== undefined && project !== PANEL_PROJECT) return false;
  if (isPanelContainer((inspect.Name ?? '').replace(/^\//, ''))) return true;
  const service = labels['com.docker.compose.service'];
  return project === PANEL_PROJECT && PANEL_SERVICES.some((s) => s === service);
}
