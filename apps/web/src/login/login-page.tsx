import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';
import { LanguageSwitch } from '../preferences/language-switch.tsx';
import { ThemeSwitch } from '../preferences/theme-switch.tsx';
import { useSession } from '../session/session-context.ts';
import { LoginForm } from './login-form.tsx';

export function LoginPage() {
  const { t } = useTranslation();
  const { status } = useSession();
  if (status === 'authenticated') return <Navigate to="/" replace />;
  return (
    <main className="auth">
      <div className="auth-col">
        <div className="auth-brand">
          <span className="brand-name">{t('app.name')}</span>
          <span className="small muted">{t('login.tagline')}</span>
        </div>
        <LoginForm />
        <div className="auth-prefs">
          <LanguageSwitch />
          <ThemeSwitch />
        </div>
        <p className="meta auth-help">{t('login.help')}</p>
      </div>
    </main>
  );
}
