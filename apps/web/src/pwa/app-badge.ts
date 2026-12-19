import type { TrafficLight } from '@vigia/shared';

type BadgeNavigator = Navigator & {
  setAppBadge?: (count: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

/** Real open problems inside a traffic light: the same number the light and the list show. */
export function openProblems(light: TrafficLight): number {
  let total = 0;
  for (const reason of light.reasons) {
    if (reason.code === 'problem-critical') total += 1;
    else if (reason.code === 'problems-open') total += reason.value ?? 0;
  }
  return total;
}

export function badgeSupported(): boolean {
  return typeof (navigator as BadgeNavigator).setAppBadge === 'function';
}

/** Puts the number on the app icon; 0 takes it away. Never fails. */
export async function showBadge(count: number): Promise<void> {
  if (!badgeSupported()) return;
  const nav = navigator as BadgeNavigator;
  try {
    if (count > 0) await nav.setAppBadge(count);
    else await nav.clearAppBadge();
  } catch {
    // The phone may refuse (no permission yet): the number is a courtesy, never an error.
  }
}
