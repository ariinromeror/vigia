import { BACKGROUND_RELOAD_HEADER } from '@vigia/shared';

/** What to pass to apiFetch: a reload nobody asked for carries a mark, so it does not renew the session. */
export function backgroundInit(background: boolean): RequestInit {
  return background ? { headers: { [BACKGROUND_RELOAD_HEADER]: '1' } } : {};
}
