import type { IconName } from '../icons/icon.tsx';

export interface MenuItem {
  id: string;
  icon: IconName;
  /** Items without a route yet are shown disabled. */
  to?: string;
}

export const MENU_ITEMS: readonly MenuItem[] = [
  { id: 'home', icon: 'home', to: '/' },
  { id: 'server', icon: 'server', to: '/server' },
  { id: 'apps', icon: 'box', to: '/apps' },
  { id: 'problems', icon: 'warn', to: '/problems' },
  { id: 'timeline', icon: 'clock', to: '/timeline' },
  { id: 'alerts', icon: 'bell', to: '/alerts' },
  { id: 'backups', icon: 'archive', to: '/backups' },
  { id: 'audit', icon: 'list', to: '/audit' },
  { id: 'settings', icon: 'sliders', to: '/settings' },
];
