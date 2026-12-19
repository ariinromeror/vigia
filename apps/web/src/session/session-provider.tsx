import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { LoginRequest, SessionInfo } from '@vigia/shared';
import { apiFetch, configureApi, setCsrfToken } from '../api/api-fetch.ts';
import { readLoginOptions, sendLogin } from '../api/passkeys.ts';
import { getPasskeyClient } from '../passkeys/passkey-client.ts';
import { parseSession } from './parse-session.ts';
import { SessionContext, type SessionStatus, type SessionValue } from './session-context.ts';

interface State {
  status: SessionStatus;
  session: SessionInfo | null;
  expired: boolean;
}

const ANONYMOUS: State = { status: 'anonymous', session: null, expired: false };
const EXPIRED: State = { ...ANONYMOUS, expired: true };

export function SessionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [state, setState] = useState<State>({ status: 'loading', session: null, expired: false });

  useEffect(() => {
    configureApi({
      navigate: (to) => {
        void navigate(to);
      },
      clearSession: () => {
        setState(EXPIRED);
      },
    });
  }, [navigate]);

  useEffect(() => {
    let ignore = false;
    apiFetch('/api/session')
      .then(parseSession)
      .then((session) => {
        if (ignore) return;
        setCsrfToken(session.csrfToken);
        setState({ status: 'authenticated', session, expired: false });
      })
      .catch(() => {
        if (!ignore) setState(ANONYMOUS);
      });
    return () => {
      ignore = true;
    };
  }, []);

  const signIn = useCallback(async (request: LoginRequest) => {
    const body = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(request),
    });
    const session = parseSession(body);
    setCsrfToken(session.csrfToken);
    setState({ status: 'authenticated', session, expired: false });
  }, []);

  const signInWithPasskey = useCallback(async () => {
    const options = await readLoginOptions();
    const answer = await getPasskeyClient().get(options);
    const session = parseSession(await sendLogin(answer));
    setCsrfToken(session.csrfToken);
    setState({ status: 'authenticated', session, expired: false });
  }, []);

  const signOut = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Leave on this side anyway: the browser must not keep showing a private page.
    }
    setCsrfToken(null);
    setState(ANONYMOUS);
  }, []);

  const adopt = useCallback((session: SessionInfo) => {
    setCsrfToken(session.csrfToken);
    setState({ status: 'authenticated', session, expired: false });
  }, []);

  const value = useMemo<SessionValue>(
    () => ({ ...state, signIn, signInWithPasskey, signOut, adopt }),
    [state, signIn, signInWithPasskey, signOut, adopt],
  );
  return <SessionContext value={value}>{children}</SessionContext>;
}
