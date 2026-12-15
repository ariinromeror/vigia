import type { ProblemDetail, ProblemNote, ProblemOccurrence, ProblemSummary } from '@vigia/shared';
import { hoursAgo } from './time.ts';

export const DEMO_PROBLEM_IDS = [
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000003',
] as const;
const [MEMORY_ID, OOM_ID, SSH_ID] = DEMO_PROBLEM_IDS;

/** The three problems of the list: one open, one resolved, one ignored. All seen in the last day. */
export function demoProblems(now: number): ProblemSummary[] {
  const base = { source: 'container', firstSeen: hoursAgo(now, 300), count: 2 } as const;
  return [
    { ...base, id: MEMORY_ID, kind: 'app-error', title: 'Memoria alta en nube', subject: null,
      apps: ['nube'], status: 'open', lastSeen: hoursAgo(now, 1) },
    { ...base, id: OOM_ID, kind: 'oom-kill', source: 'journal', count: 1,
      title: 'El sistema cerró sample-app por falta de memoria', subject: 'sample-app',
      apps: ['sample-app'], status: 'resolved', lastSeen: hoursAgo(now, 3) },
    { ...base, id: SSH_ID, kind: 'ssh-failed', source: 'journal', count: 3,
      title: 'Entradas por SSH fallidas', subject: null, apps: [], status: 'ignored',
      lastSeen: hoursAgo(now, 5) },
  ];
}

const SAMPLES: Record<string, string> = {
  [MEMORY_ID]: 'ERROR memory limit reached',
  [OOM_ID]: 'Out of memory: Killed process 4121 (sample-app)',
  [SSH_ID]: 'Failed password for invalid user admin from 203.0.113.9 port 51234 ssh2',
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
  };
}

const EVENTS: Record<string, { hours: number; message: string; app: string | null }[]> = {
  [MEMORY_ID]: [
    { hours: 1, message: 'Memory is rising while it makes previews', app: 'nube' },
    { hours: 300, message: 'Hit the limit and the system restarted nube', app: 'nube' },
  ],
  [OOM_ID]: [{ hours: 3, message: 'The system killed sample-app: out of memory', app: 'sample-app' }],
  [SSH_ID]: [{ hours: 5, message: 'Failed password for invalid user admin', app: null }],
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
