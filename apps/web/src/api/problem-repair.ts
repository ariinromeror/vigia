import type { RepairView } from '@vigia/shared';
import { apiFetch } from './api-fetch.ts';

export interface ProblemRepair {
  repair: RepairView | null;
  /** The repository on the card of the problem's app; null when it has none. */
  repo: string | null;
}

export async function loadProblemRepair(problemId: string): Promise<ProblemRepair> {
  return (await apiFetch(`/api/problems/${problemId}/repair`)) as ProblemRepair;
}

/** «Dejar para reparar»: puts the problem on the Reparador list (or returns the repair already there). */
export async function leaveForRepair(problemId: string): Promise<RepairView> {
  return (await apiFetch(`/api/problems/${problemId}/repair`, { method: 'POST', body: JSON.stringify({}) })) as RepairView;
}
