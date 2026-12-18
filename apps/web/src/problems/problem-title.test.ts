import { describe, expect, it } from 'vitest';
import type { ProblemSummary } from '@vigia/shared';
import { i18n } from '../i18n/index.ts';
import { problemTitle, sourceLabel } from './problem-title.ts';

function problem(patch: Partial<ProblemSummary>): ProblemSummary {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    source: 'journal',
    kind: 'system-error',
    title: 'Raw title',
    subject: null,
    apps: [],
    status: 'open',
    scope: 'real',
    count: 1,
    firstSeen: '2030-01-01T00:00:00.000Z',
    lastSeen: '2030-01-01T00:00:00.000Z',
    ...patch,
  };
}

const t = i18n.t.bind(i18n);

describe('problemTitle', () => {
  it('names failed SSH logins', () => {
    expect(problemTitle(problem({ kind: 'ssh-failed' }), t)).toBe('Entradas por SSH fallidas');
  });
  it('names the process the system killed for lack of memory', () => {
    expect(problemTitle(problem({ kind: 'oom-kill', subject: 'fotos' }), t)).toBe(
      'El sistema cerró fotos por falta de memoria',
    );
  });
  it('names the failed service', () => {
    expect(problemTitle(problem({ kind: 'service-failed', subject: 'docker' }), t)).toBe(
      'El servicio docker ha fallado',
    );
  });
  it('names disk errors', () => {
    expect(problemTitle(problem({ kind: 'disk-error' }), t)).toBe('Error del disco');
  });
  it('falls back to the stored title', () => {
    expect(problemTitle(problem({ kind: 'app-error', title: 'Boom' }), t)).toBe('Boom');
  });
  it('falls back to the stored title when the subject is missing', () => {
    expect(problemTitle(problem({ kind: 'oom-kill', title: 'Raw' }), t)).toBe('Raw');
  });
});

describe('sourceLabel', () => {
  it('translates both sources', () => {
    expect(sourceLabel('container', t)).toBe('Registros de la app');
    expect(sourceLabel('journal', t)).toBe('Sistema');
  });
});
