/** Every route the repairer key opens lives under this prefix; the key is worth nothing anywhere else. */
export const REPAIRER_PREFIX = '/api/repairer/';

/** The closed list of routes behind the repairer key. A route not listed here is not for Claude. */
export const REPAIRER_ROUTES = [
  { method: 'GET', url: '/api/repairer/whoami' },
  { method: 'GET', url: '/api/repairer/queue' },
  { method: 'GET', url: '/api/repairer/problems/:id/report' },
  { method: 'GET', url: '/api/repairer/week-report' },
  { method: 'POST', url: '/api/repairer/problems/:id/start' },
  { method: 'POST', url: '/api/repairer/repairs/:id/notes' },
  { method: 'POST', url: '/api/repairer/repairs/:id/applied' },
  { method: 'POST', url: '/api/repairer/repairs/:id/proposals' },
  { method: 'POST', url: '/api/repairer/noise-rules' },
] as const;

/** The name the audit log and the notes show for what Claude does through the key. */
export const REPAIRER_ACTOR = 'claude-repairer';
