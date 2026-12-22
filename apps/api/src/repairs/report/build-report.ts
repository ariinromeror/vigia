import type { Db } from '@vigia/db';
import { newNonce } from './data-mark.ts';
import { renderReport } from './render-report.ts';
import { loadReportData } from './report-data.ts';

export interface ProblemReport {
  problemId: string;
  generatedAt: string;
  truncated: boolean;
  text: string;
}

/** The report of one problem, ready to give to Claude. `null` when the problem does not exist. */
export async function buildProblemReport(db: Db, serverId: string, problemId: string, now: Date): Promise<ProblemReport | null> {
  const data = await loadReportData(db, serverId, problemId, now);
  if (!data) return null;
  const { text, truncated } = renderReport(data, newNonce());
  return { problemId, generatedAt: now.toISOString(), truncated, text };
}
