import { useState } from 'react';
import { addPasskey, readCreateOptions } from '../../api/passkeys.ts';
import { toPasskeyFailure } from '../../passkeys/passkey-errors.ts';
import { getPasskeyClient } from '../../passkeys/passkey-client.ts';
import { deviceLabel } from '../../pwa/device.ts';

type Step = 'closed' | 'code' | 'confirm';
export type AddNotice = 'exists' | 'failed' | null;

/**
 * Adding this device takes two taps: the code (which brings the options), then the device's own check.
 * A face that fails is tried again with the same options, without a new code. Closing half way saves nothing.
 */
export function useAddPasskey(onAdded: () => void) {
  const [step, setStep] = useState<Step>('closed');
  const [options, setOptions] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [notice, setNotice] = useState<AddNotice>(null);

  function open() {
    setNotice(null);
    setCancelled(false);
    setStep('code');
  }

  function close() {
    setStep('closed');
    setOptions(null);
    setCancelled(false);
  }

  /** The code dialog calls this; a wrong code throws and the dialog shows it. */
  async function askOptions(code: string) {
    setOptions(await readCreateOptions(code));
    setStep('confirm');
  }

  /** The code dialog closes itself after success; that must not close the second step. */
  function closeCodeStep() {
    setStep((now) => (now === 'code' ? 'closed' : now));
  }

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setCancelled(false);
    try {
      const response = await getPasskeyClient().create(options);
      await addPasskey(deviceLabel(), response);
      close();
      onAdded();
    } catch (error) {
      const failure = toPasskeyFailure(error);
      if (failure === 'cancelled') {
        setCancelled(true);
      } else {
        close();
        setNotice(failure === 'exists' ? 'exists' : 'failed');
      }
    } finally {
      setBusy(false);
    }
  }

  return { step, busy, cancelled, notice, open, close, askOptions, closeCodeStep, confirm };
}
