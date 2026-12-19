import { useEffect, useRef, useState, type RefObject } from 'react';
import { readLoginMethods } from '../api/passkeys.ts';
import { getPasskeyClient } from '../passkeys/passkey-client.ts';

const METHODS_TIMEOUT_MS = 4000;

export type LoginMethod = 'loading' | 'passkey' | 'password';

/**
 * Which way in the screen offers first. The face when some device has one and this browser can use it;
 * the password in every other case, also when the server cannot be asked.
 */
export function useLoginMethod(form: RefObject<HTMLElement | null>) {
  const [serverHasKeys, setServerHasKeys] = useState<boolean | null>(null);
  const [chosen, setChosen] = useState<'passkey' | 'password' | null>(null);
  const moveFocus = useRef(false);

  useEffect(() => {
    let active = true;
    // A server that never answers must not lock the password out.
    const giveUp = setTimeout(() => {
      if (active) setServerHasKeys((known) => known ?? false);
    }, METHODS_TIMEOUT_MS);
    readLoginMethods()
      .then((methods) => {
        if (active) setServerHasKeys(methods.passkey);
      })
      .catch(() => {
        if (active) setServerHasKeys(false);
      });
    return () => {
      active = false;
      clearTimeout(giveUp);
    };
  }, []);

  const canUsePasskey = serverHasKeys === true && getPasskeyClient().supported();
  const method: LoginMethod =
    serverHasKeys === null ? 'loading' : (chosen ?? (canUsePasskey ? 'passkey' : 'password'));

  // After the user swaps forms, the focus goes to the first thing of the new one.
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    form.current
      ?.querySelector<HTMLElement>('[data-face], input[name="username"]')
      ?.focus({ preventScroll: true });
  }, [method, form]);

  function show(next: 'passkey' | 'password') {
    moveFocus.current = true;
    setChosen(next);
  }

  return { method, canUsePasskey, show };
}
