import { PushSubscriptionInput } from '@vigia/shared';
import { apiFetch } from '../api/api-fetch.ts';
import { getNetwork } from '../api/network.ts';
import { i18n } from '../i18n/index.ts';
import { deviceLabel } from './device.ts';

export class PushSubscribeError extends Error {
  constructor(step: string) {
    super(`PushSubscribeError: ${step}`);
    this.name = 'PushSubscribeError';
  }
}

function keyToBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64Url.replaceAll('-', '+').replaceAll('_', '/');
  const raw = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

async function readPublicKey(): Promise<string> {
  const config = (await apiFetch('/api/push/config')) as { publicKey?: string | null };
  if (!config.publicKey) throw new PushSubscribeError('the server has no push key configured');
  return config.publicKey;
}

/**
 * Turns notifications on for this phone. Call it ONLY from a click handler:
 * browsers (iOS above all) refuse the permission prompt otherwise.
 */
export async function subscribeToPush(): Promise<void> {
  const serviceWorker = getNetwork().serviceWorker;
  if (serviceWorker === null) throw new PushSubscribeError('this browser has no service worker');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new PushSubscribeError(`permission was ${permission}`);

  const publicKey = await readPublicKey();
  const registration = await serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: keyToBytes(publicKey),
  });

  const json = subscription.toJSON();
  const body = PushSubscriptionInput.safeParse({
    endpoint: json.endpoint,
    keys: json.keys,
    label: deviceLabel(),
    lang: i18n.language === 'en' ? 'en' : 'es',
  });
  if (!body.success) throw new PushSubscribeError('the browser returned an unusable subscription');
  await apiFetch('/api/push/subscriptions', { method: 'POST', body: JSON.stringify(body.data) });
}
