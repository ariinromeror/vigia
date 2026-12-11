import type { CheckStatus } from '@vigia/shared';
import type { IconName } from '../icons/icon.tsx';

/** Look of each check result. "asleep" is info, never bad: a sleeping Render web is not down. */
export const CHECK_LOOK: Record<CheckStatus, { tone: 'ok' | 'bad' | 'info'; icon: IconName }> = {
  up: { tone: 'ok', icon: 'ok' },
  asleep: { tone: 'info', icon: 'pause' },
  down: { tone: 'bad', icon: 'bad' },
};

/** "Dormida" / "Responde" / "Caída" word keys live under appDetail.checkStatus. */
export function matchingChecks<T extends { appName: string | null; name: string; kind: string }>(
  name: string,
  checks: T[],
): T[] {
  return checks.filter(
    (check) => (check.appName ?? (check.kind === 'render' ? check.name : null)) === name,
  );
}
