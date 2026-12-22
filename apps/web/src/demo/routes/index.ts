import { ACTIONS_ROUTES } from './actions-routes.ts';
import { ALERTS_ROUTES } from './alerts-routes.ts';
import { APPS_ROUTES } from './apps-routes.ts';
import { AUDIT_ROUTES } from './audit-routes.ts';
import { BACKUPS_ROUTES } from './backups-routes.ts';
import { CONNECTIONS_ROUTES } from './connections-routes.ts';
import { HOST_ROUTES } from './host-routes.ts';
import { MAINTENANCE_ROUTES } from './maintenance-routes.ts';
import { NOISE_ROUTES } from './noise-routes.ts';
import { PASSKEYS_ROUTES } from './passkeys-routes.ts';
import { PROBLEM_NOTES_ROUTES } from './problem-notes-routes.ts';
import { PROBLEMS_ROUTES } from './problems-routes.ts';
import { PUSH_ROUTES } from './push-routes.ts';
import { PROBLEM_REPAIR_ROUTES } from './problem-repair-routes.ts';
import { REPAIRS_ROUTES } from './repairs-routes.ts';
import { REPAIRER_KEY_ROUTES } from './repairer-key-routes.ts';
import { SESSION_ROUTES } from './session-routes.ts';
import { SETTINGS_ROUTES } from './settings-routes.ts';
import { TIMELINE_ROUTES } from './timeline-routes.ts';
import { VISIT_ROUTES } from './visit-routes.ts';
import type { DemoRoute } from './types.ts';

/** Every call the web makes, one list for the whole demo. Each topic file adds its own routes. */
export const DEMO_ROUTES: DemoRoute[] = [
  ...SESSION_ROUTES,
  ...HOST_ROUTES,
  ...APPS_ROUTES,
  ...PROBLEMS_ROUTES,
  ...PROBLEM_NOTES_ROUTES,
  ...TIMELINE_ROUTES,
  ...AUDIT_ROUTES,
  ...BACKUPS_ROUTES,
  ...ALERTS_ROUTES,
  ...SETTINGS_ROUTES,
  ...CONNECTIONS_ROUTES,
  ...MAINTENANCE_ROUTES,
  ...NOISE_ROUTES,
  ...PUSH_ROUTES,
  ...PASSKEYS_ROUTES,
  ...REPAIRER_KEY_ROUTES,
  ...PROBLEM_REPAIR_ROUTES,
  ...REPAIRS_ROUTES,
  ...ACTIONS_ROUTES,
  ...VISIT_ROUTES,
];
