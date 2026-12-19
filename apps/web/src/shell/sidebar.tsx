import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { Icon } from '../icons/icon.tsx';
import { MenuPreferences } from '../preferences/menu-preferences.tsx';
import { MENU_ITEMS } from './menu-items.ts';

interface Props {
  open: boolean;
  navRef: RefObject<HTMLElement | null>;
  username: string;
  onClose: () => void;
  onSignOut: () => void;
}

export function Sidebar({ open, navRef, username, onClose, onSignOut }: Props) {
  const { t } = useTranslation();
  return (
    <>
      <nav
        className={open ? 'sidebar is-open' : 'sidebar'}
        id="menu"
        ref={navRef}
        aria-label={t('menu.label')}
      >
        <div className="sidebar-head">
          <span>{t('app.name')}</span>
          <button
            type="button"
            className="btn btn-icon btn-quiet"
            aria-label={t('menu.close')}
            onClick={onClose}
          >
            <Icon name="x" />
          </button>
        </div>
        <ul className="nav">
          {MENU_ITEMS.map((item) => (
            <li key={item.id}>
              {item.to ? (
                <NavLink className="nav-item" to={item.to} end={!item.nested} onClick={onClose}>
                  <Icon name={item.icon} />
                  {t(`menu.items.${item.id}`)}
                </NavLink>
              ) : (
                <span className="nav-item" aria-disabled="true">
                  <Icon name={item.icon} />
                  {t(`menu.items.${item.id}`)}
                </span>
              )}
            </li>
          ))}
        </ul>
        <div className="sidebar-foot">
          <MenuPreferences />
          <div className="sidebar-user">
            <span className="muted">{username}</span>
            <button type="button" className="btn btn-quiet" onClick={onSignOut}>
              <Icon name="log-out" />
              {t('shell.signOut')}
            </button>
          </div>
        </div>
      </nav>
      <div className="scrim" aria-hidden="true" onClick={onClose} />
    </>
  );
}
