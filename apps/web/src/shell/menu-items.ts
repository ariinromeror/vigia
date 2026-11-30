import type { IconName } from '../icons/icon.tsx';

export interface MenuItem {
  id: string;
  icon: IconName;
  /** Only Inicio exists so far; items without a route are shown disabled. */
  to?: string;
}

export const MENU_ITEMS: readonly MenuItem[] = [
  { id: 'home', icon: 'home', to: '/' },
  { id: 'server', icon: 'server' },
  { id: 'apps', icon: 'box' },
  { id: 'problems', icon: 'warn' },
  { id: 'timeline', icon: 'clock' },
  { id: 'alerts', icon: 'bell' },
  { id: 'backups', icon: 'archive' },
  { id: 'audit', icon: 'list' },
  { id: 'settings', icon: 'sliders' },
];
