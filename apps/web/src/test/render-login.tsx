import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { LoginPage } from '../login/login-page.tsx';
import { SessionProvider } from '../session/session-provider.tsx';

/** Renders the login route plus a stub home route, as an anonymous visitor. */
export function renderLogin(entry = '/login') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <SessionProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<p>HOME</p>} />
        </Routes>
      </SessionProvider>
    </MemoryRouter>,
  );
}
