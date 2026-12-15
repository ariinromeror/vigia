import { useCallback, useEffect, useState } from 'react';
import { getNetwork } from '../api/network.ts';
import { isIphone, isStandalone } from './device.ts';

export type PushStatus = 'checking' | 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on';

async function detectStatus(): Promise<Exclude<PushStatus, 'checking'>> {
  // An iPhone browser tab has no push at all; the fix is installing the app, so say that first.
  if (isIphone() && !isStandalone()) return 'needs-install';
  const serviceWorker = getNetwork().serviceWorker;
  if (serviceWorker === null || !('PushManager' in window) || !('Notification' in window))
    return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const registration = await serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  return Notification.permission === 'granted' && subscription ? 'on' : 'off';
}

/** What this phone can do about notifications; call refresh() after subscribing. */
export function usePush(): { status: PushStatus; refresh: () => void } {
  const [status, setStatus] = useState<PushStatus>('checking');
  const refresh = useCallback(() => {
    detectStatus().then(setStatus, () => {
      setStatus('unsupported');
    });
  }, []);
  useEffect(refresh, [refresh]);
  return { status, refresh };
}
