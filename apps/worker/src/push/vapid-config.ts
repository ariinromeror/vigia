export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

let warned = false;

/** Test helper: forget that the "not configured" notice was already logged. */
export function resetVapidWarning(): void {
  warned = false;
}

/** The three VAPID values, or null (logged once per process) when any is missing or blank. */
export function readVapidConfig(
  env: NodeJS.ProcessEnv,
  log: (msg: string) => void = (m) => {
    console.warn(m);
  },
): VapidConfig | null {
  const publicKey = env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = env.VAPID_PRIVATE_KEY?.trim();
  const subject = env.VAPID_SUBJECT?.trim();
  if (!publicKey || !privateKey || !subject) {
    if (!warned) {
      warned = true;
      log('worker: PUSH_NOT_CONFIGURED phone alerts are off (VAPID keys missing)');
    }
    return null;
  }
  return { publicKey, privateKey, subject };
}
