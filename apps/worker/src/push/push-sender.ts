import webpush from 'web-push';
import type { VapidConfig } from './vapid-config.ts';

export interface PushTarget {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}
export interface PushOptions {
  TTL: number;
  urgency: 'high' | 'normal';
  topic?: string;
}
export type PushSend = (sub: PushTarget, payload: string, opts: PushOptions) => Promise<{ statusCode: number }>;

/** The real sender: web-push with our VAPID keys. A push-service error becomes its status code. */
export function createPushSender(vapid: VapidConfig): PushSend {
  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
  return async (sub, payload, opts) => {
    try {
      const res = await webpush.sendNotification(sub, payload, opts);
      return { statusCode: res.statusCode };
    } catch (error) {
      const statusCode = (error as { statusCode?: unknown }).statusCode;
      if (typeof statusCode === 'number') return { statusCode };
      throw error;
    }
  };
}
