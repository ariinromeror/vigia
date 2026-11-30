import { useTranslation } from 'react-i18next';
import { useSession } from '../session/session-context.ts';

export function HomePage() {
  const { t } = useTranslation();
  const { session } = useSession();
  return (
    <>
      <h1 className="sr-only">{t('home.title')}</h1>
      <section className="card state" aria-labelledby="home-greeting">
        <h2 id="home-greeting">{t('home.greeting', { username: session?.username ?? '' })}</h2>
        <p className="state-title">{t('home.emptyTitle')}</p>
        <p>{t('home.emptyText')}</p>
      </section>
    </>
  );
}
