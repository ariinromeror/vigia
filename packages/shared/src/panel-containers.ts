/** Services of the Vigía stack nobody can restart, stop or start from the panel. */
export const PANEL_SERVICES = ['api', 'worker', 'gatekeeper', 'db', 'caddy'] as const;
/** Name of the Compose project of the Vigía stack. */
export const PANEL_PROJECT = 'vigia';

/** Compose names a container project-service-number; old versions used "_". */
const PANEL_NAME = new RegExp(`^${PANEL_PROJECT}[-_](${PANEL_SERVICES.join('|')})([-_]\\d+)?$`, 'i');

/** True for a container of the panel itself, by its name (vigia-api, vigia-api-1, vigia_db_1, caddy). Ignores case. */
export function isPanelContainer(name: string): boolean {
  return PANEL_NAME.test(name) || name.toLowerCase() === 'caddy';
}
