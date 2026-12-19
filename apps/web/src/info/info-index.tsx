import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { Icon } from '../icons/icon.tsx';
import { MENU_ITEMS } from '../shell/menu-items.ts';
import { aboutOf } from '../apps/about-of.ts';
import type { InfoData } from './info-context.ts';
import { appPath, screenPath } from './info-paths.ts';

function AppLinks({ data }: { data: InfoData }) {
  const { t, i18n } = useTranslation();
  if (data.apps === null) {
    return (
      <li className="info-nodata">
        <p className="state-title">{t('apps.noData.title')}</p>
        <p>{t('apps.noData.text')}</p>
      </li>
    );
  }
  return data.apps.map((app) => {
    const about = aboutOf(app.card, i18n.language);
    const test = app.card.kind === 'test' ? ` · ${t('info.testApp')}` : '';
    return (
      <li key={app.name}>
        <NavLink className="info-link info-link--app" to={appPath(app.name)}>
          <span className="info-link-name">{(app.card.name ?? app.name) + test}</span>
          {about && (
            <span className="info-link-text" lang={about.lang}>
              {about.text}
            </span>
          )}
        </NavLink>
      </li>
    );
  });
}

/** The two lists of topics: every screen of the menu and every app the server reports. */
export function InfoIndex({ data }: { data: InfoData }) {
  const { t } = useTranslation();
  return (
    <nav className="info-nav" aria-label={t('info.indexLabel')}>
      <section className="info-group">
        <h2 id="h-info-screens">{t('info.screens')}</h2>
        <ul className="info-list" aria-labelledby="h-info-screens">
          {MENU_ITEMS.filter((item) => item.to && item.id !== 'info').map((item) => (
            <li key={item.id}>
              <NavLink className="info-link" to={screenPath(item.id)}>
                <Icon name={item.icon} />
                <span>{t(`menu.items.${item.id}`)}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </section>
      <section className="info-group">
        <h2 id="h-info-apps">{t('info.apps')}</h2>
        <ul className="info-list" aria-labelledby="h-info-apps">
          <AppLinks data={data} />
        </ul>
      </section>
    </nav>
  );
}
