import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { toPasskeyFailure } from '../passkeys/passkey-errors.ts';
import { useSession } from '../session/session-context.ts';
import type { LoginFailure } from './login-errors.ts';

interface Options {
  setFailure: (failure: LoginFailure | null) => void;
  /** The server no longer knows the device's key: the password form takes over. */
  onUnknownKey: () => void;
}

/** The face button: one try at a time, and every way it can fail turns into a notice. */
export function useFaceEntry({ setFailure, onUnknownKey }: Options) {
  const { signInWithPasskey } = useSession();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const running = useRef(false);

  async function start() {
    if (running.current) return;
    running.current = true;
    setPending(true);
    setFailure(null);
    try {
      await signInWithPasskey();
      void navigate('/', { replace: true });
    } catch (error) {
      const failure = toPasskeyFailure(error);
      if (failure === 'rate-limited') setFailure({ kind: 'rate-limited' });
      else if (failure === 'unknown-key') {
        setFailure({ kind: 'passkey-unknown' });
        onUnknownKey();
      } else setFailure({ kind: 'passkey' });
    } finally {
      running.current = false;
      setPending(false);
    }
  }

  return { pending, start };
}
