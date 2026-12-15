import { demoAiSettings, type DemoLang } from '../data/ai.ts';
import { asRecord, badRequest, ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

const isLang = (value: unknown): value is DemoLang => value === 'es' || value === 'en';

/** The two settings switches: phone notices on/off, and the AI language and daily summary. */
export const SETTINGS_ROUTES: DemoRoute[] = [
  { method: 'GET', pattern: '/api/settings/notify', handle: ({ state }) => ok(state.notify) },
  {
    method: 'PUT',
    pattern: '/api/settings/notify',
    handle: ({ state, body }) => {
      const { enabled } = asRecord(body);
      if (typeof enabled !== 'boolean') return badRequest('NOTIFY_INVALID');
      state.notify = { ...state.notify, enabled };
      return ok(state.notify);
    },
  },
  {
    method: 'GET',
    pattern: '/api/settings/ai',
    handle: ({ state }) => ok({ ...demoAiSettings(state.ai.language, state.now()), summary: state.ai.summary }),
  },
  {
    method: 'PUT',
    pattern: '/api/settings/ai',
    handle: ({ state, body }) => {
      const { language, summary } = asRecord(body);
      if (language !== undefined && !isLang(language)) return badRequest('AI_SETTINGS_INVALID');
      if (summary !== undefined && typeof summary !== 'boolean') return badRequest('AI_SETTINGS_INVALID');
      state.ai = { language: language ?? state.ai.language, summary: summary ?? state.ai.summary };
      return ok({ ...demoAiSettings(state.ai.language, state.now()), summary: state.ai.summary });
    },
  },
];
