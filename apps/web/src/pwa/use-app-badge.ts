import { useEffect } from 'react';
import { useLive } from '../live/use-live.ts';
import { badgeSupported, openProblems, showBadge } from './app-badge.ts';
import { isStandalone } from './device.ts';

/** Only in the installed app and where badges exist; otherwise it does not even subscribe. */
export function useAppBadge(): void {
  const light = useLive('traffic-light', isStandalone() && badgeSupported()).data;
  useEffect(() => {
    if (light) void showBadge(openProblems(light));
  }, [light]);
}
