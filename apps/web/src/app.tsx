import { Navigate, Route, Routes } from 'react-router';
import { HomePage } from './home/home-page.tsx';
import { IconsSprite } from './icons/icons-sprite.tsx';
import { LoginPage } from './login/login-page.tsx';
import { RequireSession } from './session/require-session.tsx';
import { SessionProvider } from './session/session-provider.tsx';
import { AppShell } from './shell/app-shell.tsx';

/** Needs a Router around it (BrowserRouter in main.tsx, MemoryRouter in tests). */
export function App() {
  return (
    <SessionProvider>
      <IconsSprite />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireSession />}>
          <Route element={<AppShell />}>
            <Route index element={<HomePage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </SessionProvider>
  );
}
