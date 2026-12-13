import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { LoginPage } from '../login/login-page.tsx';
import { SessionProvider } from '../session/session-provider.tsx';
import { RequireSetupDone } from './require-setup-done.tsx';
import { SetupPage } from './setup-page.tsx';

/** Renders /setup, the gated /login and a stub home, the way app.tsx wires them. */
export function renderSetup(entry = '/setup') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <SessionProvider>
        <Routes>
          <Route path="/setup" element={<SetupPage />} />
          <Route element={<RequireSetupDone />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<p>HOME</p>} />
          </Route>
        </Routes>
      </SessionProvider>
    </MemoryRouter>,
  );
}

export const state = (phase: string) => ({
  'GET /api/setup/state': () => ({ status: 200, body: { phase } }),
});
