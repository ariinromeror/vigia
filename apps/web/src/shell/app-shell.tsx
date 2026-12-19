import { useTranslation } from 'react-i18next';
import { Link, Outlet } from 'react-router';
import { Icon } from '../icons/icon.tsx';
import { HelpLink } from '../info/help-link.tsx';
import { useAppBadge } from '../pwa/use-app-badge.ts';
import { useSession } from '../session/session-context.ts';
import { Sidebar } from './sidebar.tsx';
import { VisitProvider } from '../visit/visit-provider.tsx';
import { useMenu } from './use-menu.ts';

/** Top bar + side menu around the page content. */
export function AppShell() {
  const { t } = useTranslation();
  const { session, signOut } = useSession();
  const menu = useMenu();
  useAppBadge();
  return (
    <div className="app">
      <header className="topbar">
        <button
          type="button"
          ref={menu.menuButton}
          className="btn btn-icon btn-quiet menu-btn"
          aria-label={t('menu.open')}
          aria-controls="menu"
          aria-expanded={menu.open}
          onClick={menu.openMenu}
        >
          <Icon name="menu" />
        </button>
        <Link className="brand" to="/">
          <span className="brand-name">{t('app.name')}</span>
          <span className="brand-server">{t('app.server')}</span>
        </Link>
        <HelpLink />
      </header>
      <Sidebar
        open={menu.open}
        navRef={menu.nav}
        username={session?.username ?? ''}
        onClose={menu.close}
        onSignOut={() => {
          void signOut();
        }}
      />
      <main className="page" id="main">
        <VisitProvider>
          <Outlet />
        </VisitProvider>
      </main>
    </div>
  );
}
