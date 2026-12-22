import { Navigate, Route, Routes } from 'react-router';
import { AlertsPage } from './alerts/alerts-page.tsx';
import { AppDetailPage } from './app-detail/app-detail-page.tsx';
import { AppsPage } from './apps/apps-page.tsx';
import { AuditPage } from './audit/audit-page.tsx';
import { BackupsPage } from './backups/backups-page.tsx';
import { HomePage } from './home/home-page.tsx';
import { AppTopic } from './info/app-topic.tsx';
import { ScreenTopic } from './info/screen-topic.tsx';
import { InfoHome } from './info/info-home.tsx';
import { InfoLayout } from './info/info-layout.tsx';
import { InfoNotFound } from './info/info-not-found.tsx';
import { IconsSprite } from './icons/icons-sprite.tsx';
import { LiveProvider } from './live/live-provider.tsx';
import { LoginPage } from './login/login-page.tsx';
import { ProblemDetailPage } from './problem-detail/problem-detail-page.tsx';
import { ProblemsPage } from './problems/problems-page.tsx';
import { RepairsPage } from './repairs/repairs-page.tsx';
import { RequireSession } from './session/require-session.tsx';
import { ServerPage } from './server/server-page.tsx';
import { RequireSetupDone } from './setup/require-setup-done.tsx';
import { SetupPage } from './setup/setup-page.tsx';
import { SettingsPage } from './settings/settings-page.tsx';
import { SessionProvider } from './session/session-provider.tsx';
import { AppShell } from './shell/app-shell.tsx';
import { useSwNavigation } from './pwa/use-sw-navigation.ts';
import { TimelinePage } from './timeline/timeline-page.tsx';

/** Needs a Router around it (BrowserRouter in main.tsx, MemoryRouter in tests). */
export function App() {
  useSwNavigation();
  return (
    <SessionProvider>
      <LiveProvider>
        <IconsSprite />
        <Routes>
          <Route path="/setup" element={<SetupPage />} />
          <Route element={<RequireSetupDone />}>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<RequireSession />}>
              <Route element={<AppShell />}>
                <Route index element={<HomePage />} />
                <Route path="server" element={<ServerPage />} />
                <Route path="apps" element={<AppsPage />} />
                <Route path="apps/:name" element={<AppDetailPage />} />
                <Route path="problems" element={<ProblemsPage />} />
                <Route path="problems/:id" element={<ProblemDetailPage />} />
                <Route path="repairs" element={<RepairsPage />} />
                <Route path="timeline" element={<TimelinePage />} />
                <Route path="alerts" element={<AlertsPage />} />
                <Route path="backups" element={<BackupsPage />} />
                <Route path="audit" element={<AuditPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="info" element={<InfoLayout />}>
                  <Route index element={<InfoHome />} />
                  <Route path="screen/:id" element={<ScreenTopic />} />
                  <Route path="app/:name" element={<AppTopic />} />
                  <Route path="*" element={<InfoNotFound />} />
                </Route>
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </LiveProvider>
    </SessionProvider>
  );
}
