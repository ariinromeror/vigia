import type { TFunction } from 'i18next';
import type { EventSource, ProblemSummary } from '@vigia/shared';

/** Readable title of a problem, built from its kind so it follows the active language. */
export function problemTitle(problem: ProblemSummary, t: TFunction): string {
  const { kind, subject } = problem;
  if (kind === 'ssh-failed') return t('problems.title.sshFailed');
  if (kind === 'disk-error') return t('problems.title.diskError');
  if (kind === 'oom-kill' && subject !== null) return t('problems.title.oomKill', { subject });
  if (kind === 'service-failed' && subject !== null)
    return t('problems.title.serviceFailed', { subject });
  return problem.title;
}

/** Where the problem was seen, in words. */
export function sourceLabel(source: EventSource, t: TFunction): string {
  return t(`problems.source.${source}`);
}
