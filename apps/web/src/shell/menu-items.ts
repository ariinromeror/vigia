import type { IconName } from '../icons/icon.tsx';

export interface MenuItem {
  id: string;
  icon: IconName;
  /** Items without a route yet are shown disabled. */
  to?: string;
  /** The item stays marked on the pages under it (Info topics). */
  nested?: boolean;
}

export const MENU_ITEMS: readonly MenuItem[] = [
  { id: 'home', icon: 'home', to: '/' },
  { id: 'server', icon: 'server', to: '/server' },
  { id: 'apps', icon: 'box', to: '/apps' },
  { id: 'problems', icon: 'warn', to: '/problems' },
  { id: 'repairs', icon: 'wrench', to: '/repairs' },
  { id: 'timeline', icon: 'clock', to: '/timeline' },
  { id: 'alerts', icon: 'bell', to: '/alerts' },
  { id: 'backups', icon: 'archive', to: '/backups' },
  { id: 'audit', icon: 'list', to: '/audit' },
  { id: 'settings', icon: 'sliders', to: '/settings' },
  { id: 'info', icon: 'info', to: '/info', nested: true },
];
