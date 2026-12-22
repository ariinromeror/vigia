import type { ProposalView, RepairView, Scoreboard } from '@vigia/shared';
import { apiFetch } from './api-fetch.ts';

type Section = 'to-repair' | 'waiting' | 'history';

export async function loadScoreboard(init?: RequestInit): Promise<Scoreboard> {
  return (await apiFetch('/api/repairs/scoreboard', init)) as Scoreboard;
}

export async function loadRepairs(section: Section, init?: RequestInit): Promise<RepairView[]> {
  const { items } = (await apiFetch(`/api/repairs?section=${section}`, init)) as { items: RepairView[] };
  return items;
}

export async function loadWaitingProposals(init?: RequestInit): Promise<ProposalView[]> {
  const { items } = (await apiFetch('/api/repairs/proposals?status=waiting', init)) as { items: ProposalView[] };
  return items;
}

/** Needs a fresh 6-digit code. */
export async function approveProposal(id: string, code: string): Promise<void> {
  await apiFetch(`/api/repairs/proposals/${id}/approve`, { method: 'POST', body: JSON.stringify({ code }) });
}

export async function rejectProposal(id: string): Promise<void> {
  await apiFetch(`/api/repairs/proposals/${id}/reject`, { method: 'POST', body: JSON.stringify({}) });
}
