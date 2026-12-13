import { useTranslation } from 'react-i18next';
import { Navigate, Outlet } from 'react-router';
import { useSession } from '../session/session-context.ts';
import { useSetupPhase } from './use-setup-phase.ts';

/**
 * Layout route for /login and the panel. While the first-time setup is not finished it sends
 * the visitor to /setup. If the setup state cannot be read (outside Tailscale, server down)
 * it lets the visitor through: the panel's own login still protects everything.
 */
export function RequireSetupDone() {
  const { t } = useTranslation();
  const { state } = useSetupPhase();
  const { status } = useSession();
  if (
    state.status === 'loading' ||
    (state.status === 'ready' && state.phase === 'finishing' && status === 'loading')
  ) {
    return (
      <main className="state" role="status">
        <p>{t('session.checking')}</p>
      </main>
    );
  }
  if (state.status === 'ready') {
    const { phase } = state;
    // "finishing": the user exists. They can still sign in; only a signed-in person goes back to the last steps.
    if (phase === 'needs-code' || phase === 'open') return <Navigate to="/setup" replace />;
    if (phase === 'finishing' && status === 'authenticated')
      return <Navigate to="/setup" replace />;
  }
  return <Outlet />;
}
