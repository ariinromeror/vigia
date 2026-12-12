import type { ActionRequest, ActionResult, AppAction } from '@vigia/shared';
import { apiFetch } from './api-fetch.ts';

/** Asks the server to restart, stop or start an app. The fresh 6-digit code travels with it. */
export async function postAppAction(
  name: string,
  action: AppAction,
  code: string,
): Promise<ActionResult> {
  const body: ActionRequest = { action, code };
  const reply = await apiFetch(`/api/apps/${encodeURIComponent(name)}/actions`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return reply as ActionResult;
}
