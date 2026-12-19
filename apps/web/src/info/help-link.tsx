import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { Icon } from '../icons/icon.tsx';
import { MENU_ITEMS } from '../shell/menu-items.ts';
import { INFO_PATH, screenPath } from './info-paths.ts';
import { topicOf } from './screen-topics.ts';

/** Menu screen of an address: '/apps/nube' → 'apps', '/' → 'home', '/info/…' → null. */
export function screenIdOf(pathname: string): string | null {
  const first = pathname.split('/').filter(Boolean)[0];
  if (first === undefined) return 'home';
  if (first === INFO_PATH.slice(1)) return null;
  const item = MENU_ITEMS.find((candidate) => candidate.to === `/${first}`);
  return item && topicOf(item.id) ? item.id : null;
}

/** The one «?» of the top bar: opens the Info topic of the screen you are on. */
export function HelpLink(): ReactElement | null {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const id = screenIdOf(pathname);
  if (id === null) return null;
  return (
    <Link
      className="btn btn-icon btn-quiet help-link"
      to={screenPath(id)}
      aria-label={t('info.help', { screen: t(`menu.items.${id}`) })}
    >
      <Icon name="help" />
    </Link>
  );
}
