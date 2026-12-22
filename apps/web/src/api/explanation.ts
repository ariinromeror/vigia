import { apiFetch } from './api-fetch.ts';

export type ExplanationStatus = 'ready' | 'pending' | 'no-quota' | 'off';

export interface ExplanationAnswer {
  status: ExplanationStatus;
  explanation?: { simple: string; technical: string; confidence: string; lang: string; provider: string; model: string };
}

export const readExplanation = async (id: string, lang: string, init?: RequestInit) =>
  (await apiFetch(`/api/problems/${id}/explanation?lang=${lang}`, init)) as ExplanationAnswer;

export const askExplanation = async (id: string, lang: string) =>
  (await apiFetch(`/api/problems/${id}/explain?lang=${lang}`, { method: 'POST' })) as ExplanationAnswer;
