import { z } from 'zod';

/** The repository Claude opens when an app has none on its card. */
export const VIGIA_REPO = 'ariinromeror/vigia';

const REPO_SHAPE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const ProblemId = z.uuid();

export type RepairTarget = { problemId: string } | 'week';

/** The slash command Claude gets: it carries the problem number only, never a log line. */
export function repairCommand(target: RepairTarget): string {
  if (target === 'week') return '/reparar semana';
  if (!ProblemId.safeParse(target.problemId).success) {
    throw new Error('REPAIR_LINK_BAD_ID: the problem id is not a UUID');
  }
  return `/reparar problema ${target.problemId}`;
}

/** The link that opens Claude Code on the repository with the command typed in. */
export function repairLink(target: RepairTarget, repo: string | null): string {
  const safeRepo = repo !== null && REPO_SHAPE.test(repo) ? repo : VIGIA_REPO;
  return `claude-cli://open?repo=${encodeURIComponent(safeRepo)}&q=${encodeURIComponent(repairCommand(target))}`;
}
