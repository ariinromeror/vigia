import type { IconName } from '../icons/icon.tsx';
import type { ContainerStatusKey, RenderStatusKey } from './build-app-rows.ts';

export const CONTAINER_STATUS_ICON: Record<ContainerStatusKey, IconName> = {
  running: 'ok',
  restarting: 'refresh',
  stopped: 'stop',
  unhealthy: 'bad',
};

export const RENDER_STATUS_ICON: Record<RenderStatusKey, IconName> = {
  up: 'ok',
  asleep: 'pause',
  down: 'bad',
  unknown: 'info',
};
