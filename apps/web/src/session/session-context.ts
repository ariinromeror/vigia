import { createContext, useContext } from 'react';
import type { LoginRequest, SessionInfo } from '@vigia/shared';

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous';

export interface SessionValue {
  status: SessionStatus;
  session: SessionInfo | null;
  /** True when the session ended by itself (not by the user pressing Salir). */
  expired: boolean;
  signIn: (request: LoginRequest) => Promise<void>;
  /** Asks the device for its face or fingerprint and, if the server accepts it, opens the session. */
  signInWithPasskey: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Starts using a session the server just created (the first-time wizard makes the first one). */
  adopt: (session: SessionInfo) => void;
}

export const SessionContext = createContext<SessionValue | null>(null);

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (value === null) throw new Error('useSession must be used inside a SessionProvider');
  return value;
}
