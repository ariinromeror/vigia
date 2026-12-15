import type { MaintenanceWindow, NotifySettings } from '@vigia/shared';

export const demoNotifySettings = (): NotifySettings => ({
  enabled: true,
  heartbeat: { lastOkAt: null, lastError: null },
});

/** No phone is registered: the demo has no service worker, so it cannot receive notices. */
export const demoPushDevices = (): { items: never[] } => ({ items: [] });

export const demoMaintenance = (): MaintenanceWindow[] => [];
