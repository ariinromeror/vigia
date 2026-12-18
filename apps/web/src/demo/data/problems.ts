import type { ProblemDetail, ProblemNote, ProblemOccurrence, ProblemSummary } from '@vigia/shared';
import { DEMO_MUTE_REASON } from './noise-rules.ts';
import { hoursAgo } from './time.ts';

export const DEMO_PROBLEM_IDS = [
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000003',
  '00000000-0000-4000-8000-000000000004',
  '00000000-0000-4000-8000-000000000005',
  '00000000-0000-4000-8000-000000000006',
  '00000000-0000-4000-8000-000000000007',
  '00000000-0000-4000-8000-000000000008',
] as const;
const [MEMORY_ID, OOM_ID, SSH_ID, MAIL_ID, SHOP_ID, TEST_ID, STARTUP_ID, MUTED_ID] = DEMO_PROBLEM_IDS;

/** A problem counts for the light, and shows under "Reales", when it is open and real. */
export const countsForLight = (problem: Pick<ProblemSummary, 'status' | 'scope'>): boolean =>
  problem.status === 'open' && problem.scope === 'real';

/**
 * Eight problems in four groups: five real (three open, one resolved, one ignored), one test, one at startup and one
 * muted by the demo rule. All seen in the last day.
 */
export function demoProblems(now: number): ProblemSummary[] {
  const base = { source: 'container', scope: 'real', firstSeen: hoursAgo(now, 300), count: 2 } as const;
  return [
    { ...base, id: MEMORY_ID, kind: 'app-error', title: 'Memoria alta en nube', subject: null,
      apps: ['nube'], status: 'open', lastSeen: hoursAgo(now, 1) },
    { ...base, id: OOM_ID, kind: 'oom-kill', source: 'journal', count: 1,
      title: 'El sistema cerró sample-app por falta de memoria', subject: 'sample-app',
      apps: ['sample-app'], status: 'resolved', lastSeen: hoursAgo(now, 3) },
    { ...base, id: SSH_ID, kind: 'ssh-failed', source: 'journal', count: 3,
      title: 'Entradas por SSH fallidas', subject: null, apps: [], status: 'ignored',
      lastSeen: hoursAgo(now, 5) },
    { ...base, id: MAIL_ID, kind: 'app-error', title: 'El blog no consigue enviar correos', subject: null,
      apps: ['blog'], status: 'open', count: 4, lastSeen: hoursAgo(now, 2) },
    { ...base, id: SHOP_ID, kind: 'app-error', title: 'La base de datos de tienda-demo responde lenta', subject: null,
      apps: ['tienda-demo'], status: 'open', count: 7, lastSeen: hoursAgo(now, 4) },
    { ...base, id: TEST_ID, scope: 'test', kind: 'app-error', title: 'Prueba de carga de sample-app: demasiadas peticiones',
      subject: null, apps: ['sample-app'], status: 'open', count: 12, lastSeen: hoursAgo(now, 6) },
    { ...base, id: STARTUP_ID, scope: 'startup', kind: 'service-failed', source: 'journal',
      title: 'Un servicio de red tardó en arrancar', subject: 'systemd-networkd-wait-online.service', apps: [],
      status: 'open', count: 3, lastSeen: hoursAgo(now, 8) },
    { ...base, id: MUTED_ID, scope: 'muted', kind: 'app-error', title: 'Faltan miniaturas en el blog', subject: null,
      apps: ['blog'], status: 'open', count: 40, lastSeen: hoursAgo(now, 3) },
  ];
}

const SAMPLES: Record<string, string> = {
  [MEMORY_ID]: 'ERROR memory limit reached',
  [OOM_ID]: 'Out of memory: Killed process 4121 (sample-app)',
  [SSH_ID]: 'Failed password for invalid user admin from 203.0.113.9 port 51234 ssh2',
  [MAIL_ID]: 'ERROR SMTP connection refused while sending the weekly digest',
  [SHOP_ID]: 'WARN query took 4210 ms: select * from orders',
  [TEST_ID]: 'ERROR load test: too many requests',
  [STARTUP_ID]: 'systemd-networkd-wait-online.service: Failed with result timeout',
  [MUTED_ID]: 'WARN thumbnail 42 missing, rebuilding',
};

export function demoProblemDetail(id: string, now: number): ProblemDetail | null {
  const summary = demoProblems(now).find((problem) => problem.id === id);
  if (!summary) return null;
  const isFirst = id === MEMORY_ID;
  return {
    ...summary,
    sample: SAMPLES[id] ?? '',
    resolvedAt: isFirst ? hoursAgo(now, 200) : summary.status === 'resolved' ? hoursAgo(now, 2.5) : null,
    reopenedAt: isFirst ? hoursAgo(now, 1) : null,
    reopenCount: isFirst ? 1 : 0,
    hasNote: isFirst,
    mutedReason: summary.scope === 'muted' ? DEMO_MUTE_REASON : null,
  };
}

const EVENTS: Record<string, { hours: number; message: string; app: string | null }[]> = {
  [MEMORY_ID]: [
    { hours: 1, message: 'Memory is rising while it makes previews', app: 'nube' },
    { hours: 300, message: 'Hit the limit and the system restarted nube', app: 'nube' },
  ],
  [OOM_ID]: [{ hours: 3, message: 'The system killed sample-app: out of memory', app: 'sample-app' }],
  [SSH_ID]: [{ hours: 5, message: 'Failed password for invalid user admin', app: null }],
  [MAIL_ID]: [{ hours: 2, message: 'SMTP connection refused while sending the weekly digest', app: 'blog' }],
  [SHOP_ID]: [{ hours: 4, message: 'Query took 4210 ms: select * from orders', app: 'tienda-demo' }],
  [TEST_ID]: [{ hours: 6, message: 'Load test: too many requests', app: 'sample-app' }],
  [STARTUP_ID]: [{ hours: 8, message: 'Failed with result timeout', app: null }],
  [MUTED_ID]: [{ hours: 3, message: 'Thumbnail 42 missing, rebuilding', app: 'blog' }],
};

export const demoProblemEvents = (id: string, now: number): ProblemOccurrence[] =>
  (EVENTS[id] ?? []).map((event) => ({ at: hoursAgo(now, event.hours), message: event.message, app: event.app }));

/** Only the first problem has a note; the others answer null (the route turns that into 404). */
export const demoProblemNote = (id: string, now: number): ProblemNote | null =>
  id === MEMORY_ID
    ? {
        body: 'Happened after uploading the trip photos.\nRestarted nube and set preview_concurrency_all to 2.',
        updatedAt: hoursAgo(now, 199),
      }
    : null;
