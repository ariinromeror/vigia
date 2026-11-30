import { useTranslation } from 'react-i18next';
import { Navigate, Outlet } from 'react-router';
import { useSession } from './session-context.ts';

/** Layout route: shows its children only to a signed-in user. */
export function RequireSession() {
  const { status, expired } = useSession();
  const { t } = useTranslation();
  if (status === 'loading') {
    return (
      <main className="state" role="status">
        <p>{t('session.checking')}</p>
      </main>
    );
  }
  if (status === 'anonymous')
    return <Navigate to={expired ? '/login?expired=1' : '/login'} replace />;
  return <Outlet />;
}
